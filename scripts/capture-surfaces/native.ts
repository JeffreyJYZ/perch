/**
 * Window plumbing for the two native surfaces. The webview snapshot cannot see a native sibling
 * view, so each surface is photographed as a whole window with `screencapture -l <windowNumber>`.
 * The number is the same `window <label> number <n>` line crust prints at window create.
 *
 * The browser dock is a second WKWebView inside the main window. An off-Space probe leaves it
 * suspended, so `screencapture -l` photographs the page behind an empty hole. `testing.hold` keeps
 * WebKit's occlusion disable and AppKit's window composited bit up until `testing.release`, so the
 * native path carries a probe driver that takes the hold once the dock has opened and releases it
 * when the PNG has landed. `testing` is page-invoked, so the driver is a script injected into the
 * throwaway capture worktree (never the checkout) and removed when the row finishes.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { png } from "./launcher.ts";
export const HOLD_OK = "native hold ok";
export const HOLD_FAILED = "native hold failed";
export const HOLD_RELEASED = "native hold released";
export const HOLD_RELEASE_FAILED = "native hold release failed";
export const DOCK_OPEN = "native dock open";
/** The dock surface label the page's browser pane opens (`browser-pane.js`). */
export const DOCK_LABEL = "perch-browser";
export type BootOptions = {
	cache: string;
	worktree: string;
	name: string;
	env: Record<string, string>;
	captureMs: number;
	deadline?: number;
	track: (pid: number) => void;
	trackGroup: (pid: number) => void;
};

export type BootResult = { main: number; error: string; hold: string };
/** The first `window <label> number <n>,` line crust prints at window create. */
export function readWindowNumber(logText: string, label = "main"): number {
	const match = logText.match(new RegExp(`window\\s+${label}\\s+number\\s+(\\d+),`));
	return match ? Number(match[1]) : 0;
}

/** Photograph one window by its number; a nonzero exit is the exact refusal, never a guess. */
export function shotWindow(windowNumber: number, destination: string): void {
	const run = Bun.spawnSync(
		["screencapture", "-x", "-o", "-l", String(windowNumber), destination],
		{ stdout: "ignore", stderr: "pipe" },
	);
	if (run.exitCode !== 0) {
		const detail = new TextDecoder().decode(run.stderr).trim();
		throw new Error(`screencapture -l ${windowNumber}: ${detail || `exit ${run.exitCode}`}`);
	}
	if (!png(destination)) throw new Error(`screencapture -l ${windowNumber}: no PNG written`);
}

/** A target frame only counts when it differs from the app-without-the-view baseline. */
export function distinguishable(
	baseline: { median: number; mean: number },
	target: { median: number; mean: number },
): boolean {
	if (target.mean < 3) return false; // an all-black frame is a failed capture, not a panel
	return Math.abs(target.median - baseline.median) >= 3 || Math.abs(target.mean - baseline.mean) >= 3;
}

/**
 * A page driver for one boot: hold the window open once the dock surface exists, then release when
 * the native path writes `marker` after `screencapture`. Single quotes only, so the inline script
 * needs no escaping beyond the two values interpolated here.
 */
function holdDriver(marker: string, label: string, target?: string): string {
	return `(() => {
  const log = (line) => { try { const p = window.crust.invoke("logging", "write", { level: "info", message: line }); if (p && p.catch) p.catch(() => {}); } catch {} };
  const marker = ${JSON.stringify(marker)};
  const label = ${JSON.stringify(label)};
  const target = ${JSON.stringify(target ?? null)};
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const report = (line) => {
    console.warn(line);
    log(line);
  };
  async function invoke(plugin, command, args) {
    try { return await window.crust.invoke(plugin, command, args); }
    catch (error) { return { ok: false, message: String(error && error.message ? error.message : error) }; }
  }
  async function takeHold() {
    let last = "no answer";
    for (let i = 0; i < 60; i += 1) {
      const held = await invoke("testing", "hold", { label, ttlMs: 60000 });
      if (held && held.ok === true) return "";
      last = String(held && (held.message || held.code) ? held.message || held.code : held);
      await wait(250);
    }
    return last;
  }
  async function waitDock() {
    let last = "no answer";
    for (let i = 0; i < 60; i += 1) {
      const state = await invoke("browser", "state", { label: ${JSON.stringify(DOCK_LABEL)} });
      if (state && state.ok === true) return "";
      last = String(state && (state.message || state.code) ? state.message || state.code : state);
      await wait(250);
    }
    return last;
  }
  async function run() {
    for (let i = 0; i < 100 && !(window.crust && window.crust.invoke); i += 1) await wait(100);
    if (!(window.crust && window.crust.invoke)) { log("native hold failed: no crust client"); return; }
    const holdWhy = await takeHold();
    if (holdWhy !== "") { report("native hold failed: testing.hold " + holdWhy); return; }
    report("native hold ok");
    const dockWhy = await waitDock();
    if (dockWhy !== "") { report("native hold failed: dock surface never opened (" + dockWhy + ")"); return; }
    report("native dock open");
    if (target) {
      await wait(500);
      const shot = await invoke("browser", "capture", { label: "perch-browser" });
      if (!(shot && typeof shot.png === "string" && shot.png.length > 0)) {
        report("native hold failed: browser.capture " + String(shot && (shot.message || shot.code) ? shot.message || shot.code : shot));
        const released = await invoke("testing", "release", { label });
        report(released && released.ok === true ? "native hold released" : "native hold release failed: " + String(released && (released.message || released.code)));
        return;
      }
      const written = await invoke("fs", "writeBinary", { path: target, bytes: { __crustBytes: shot.png } });
      if (!(written && written.ok !== false)) {
        report("native hold failed: fs.writeBinary " + String(written && (written.message || written.code) ? written.message || written.code : written));
      } else {
        report("native browser capture ok");
      }
      const released = await invoke("testing", "release", { label });
      report(released && released.ok === true ? "native hold released" : "native hold release failed: " + String(released && (released.message || released.code)));
      return;
    }
    for (let i = 0; i < 600; i += 1) {
      const read = await invoke("fs", "readTextFile", { path: marker });
      if (typeof read !== "string") { await wait(200); continue; }
      const released = await invoke("testing", "release", { label });
      report(released && released.ok === true ? "native hold released" : "native hold release failed: " + String(released && (released.message || released.code)));
      return;
    }
  }
  void run();
})();`;
}

/**
 * Append the probe driver to the disposable worktree's page. Returns the original HTML so the row
 * can put it back; `undefined` means there was no page to patch.
 */
export function injectHoldDriver(
	worktree: string,
	marker: string,
	label = "main",
	target?: string,
): string | undefined {
	const path = join(worktree, "public", "index.html");
	if (!existsSync(path)) return undefined;
	const original = readFileSync(path, "utf8");
	if (!original.includes("</body>")) return undefined;
	const tag = `\t\t<script>${holdDriver(marker, label, target)}</script>\n`;
	writeFileSync(path, original.replace("</body>", `${tag}\t</body>`));
	return original;
}

/** Put the worktree's page back so a later surface in the same run never loads the driver. */
export function restoreIndex(worktree: string, original: string | undefined): void {
	if (original === undefined) return;
	writeFileSync(join(worktree, "public", "index.html"), original);
}

type HoldWait = { ok: boolean; line: string };

/** Poll the boot log for the driver's hold result, either spelling. */
export async function waitForHold(log: string, timeoutMs: number): Promise<HoldWait> {
	return waitForEither(log, [HOLD_OK, HOLD_FAILED], timeoutMs);
}

/** Poll for the dock surface after the hold, so the frame is taken once the pane has opened. */
export async function waitForDock(log: string, timeoutMs: number): Promise<HoldWait> {
	return waitForEither(log, [DOCK_OPEN, HOLD_FAILED], timeoutMs);
}

/** Poll for the explicit release after the marker landed. */
export async function waitForRelease(log: string, timeoutMs: number): Promise<HoldWait> {
	return waitForEither(log, [HOLD_RELEASED, HOLD_RELEASE_FAILED], timeoutMs);
}

async function waitForEither(
	log: string,
	[good, bad]: [string, string],
	timeoutMs: number,
): Promise<HoldWait> {
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		const text = await Bun.file(log).text();
		const line = text.split("\n").find((item) => item.includes(good) || item.includes(bad));
		if (line) return { ok: line.includes(good), line: line.trim() };
		await Bun.sleep(100);
	}
	return { ok: false, line: "" };
}
