import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const PREVIEW_OPEN = "native preview open";
export const PREVIEW_REFUSED = "native preview refused";

export type HoldWait = { ok: boolean; line: string };

function previewHoldDriver(marker: string, label: string, filePaths: string[]): string {
	return `(() => {
  const log = (line) => { try { const p = window.crust.invoke("logging", "write", { level: "info", message: line }); if (p && p.catch) p.catch(() => {}); } catch {} };
  const marker = ${JSON.stringify(marker)};
  const label = ${JSON.stringify(label)};
  const filePaths = ${JSON.stringify(filePaths)};
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const report = (line) => { console.warn(line); log(line); };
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
  async function run() {
    for (let i = 0; i < 100 && !(window.crust && window.crust.invoke); i += 1) await wait(100);
    if (!(window.crust && window.crust.invoke)) { log("native hold failed: no crust client"); return; }
    const holdWhy = await takeHold();
    if (holdWhy !== "") { report("native hold failed: testing.hold " + holdWhy); return; }
    report("native hold ok");
    let opened = false;
    for (const filePath of filePaths) {
      const show = await invoke("preview", "show", { path: filePath });
      if (show && show.ok === false) { report("native preview refused: " + String(show.message || show.reason || show) + " :: " + filePath); continue; }
      report("native preview waiting: " + filePath);
      for (let i = 0; i < 10; i += 1) await wait(250);
      opened = true;
      report("native preview open: " + filePath);
      break;
    }
    if (!opened) return;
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

export function injectPreviewHoldDriver(
	worktree: string,
	marker: string,
	filePaths: string | string[],
	label = "main",
): string | undefined {
	const path = join(worktree, "public", "index.html");
	if (!existsSync(path)) return undefined;
	const original = readFileSync(path, "utf8");
	if (!original.includes("</body>")) return undefined;
	const tag = `\t\t<script>${previewHoldDriver(marker, label, Array.isArray(filePaths) ? filePaths : [filePaths])}</script>\n`;
	writeFileSync(path, original.replace("</body>", `${tag}\t</body>`));
	return original;
}

export async function waitForPreview(log: string, timeoutMs: number): Promise<HoldWait> {
	// Need access to waitForEither; re-implement polling here.
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		const text = await Bun.file(log).text();
		const line = text.split("\n").find((item) =>
			item.includes(PREVIEW_OPEN) || item.includes(PREVIEW_REFUSED) || item.includes("native hold failed"),
		);
		if (line) return { ok: line.includes(PREVIEW_OPEN), line: line.trim() };
		await Bun.sleep(100);
	}
	return { ok: false, line: "" };
}