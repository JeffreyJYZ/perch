/**
 * Worktree-only mailbox pump, the same idea as capture-surfaces/metrics.ts.
 * With `testing.activation: "none"` the hidden webview's own timer can miss a parked
 * action; calling the mounted tick drains the mailbox the visible window would drain.
 * No pixels, no input, no activation, and no change to the checkout.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const PUMP_FILE = "geometry-pump.js";

const SCRIPT = `// Probe-only: drain the same mailbox the window's own tick drains.
const say = (m) => void window.crust?.invoke?.("logging", "write", { level: "info", message: "geometry-pump " + m });
say("start crust=" + Boolean(window.crust));
window.crust?.ready?.then(async () => {
  say("ready");
  const { controls } = await import("/ui/app.js");
  say("imported tick=" + Boolean(controls.stateTick));
  let attempts = 0;
  const pump = setInterval(() => {
    // app.js boots asynchronously: controls.stateTick is assigned after awaits.
    if (controls.stateTick) void controls.stateTick.tick();
    attempts += 1;
    if (attempts >= 90) clearInterval(pump);
  }, 500);
}).catch((error) => say("failed " + String(error)));
`;

export function installPump(worktree: string): void {
	writeFileSync(join(worktree, "public", PUMP_FILE), SCRIPT, "utf8");
	const index = join(worktree, "public", "index.html");
	const html = readFileSync(index, "utf8");
	const tag = `<script type="module" src="/${PUMP_FILE}"></script>`;
	if (html.includes(tag)) return;
	const anchor = '<script type="module" src="/ui/theme.js"></script>';
	if (!html.includes(anchor)) throw new Error("index.html has no theme script anchor");
	writeFileSync(index, html.replace(anchor, `${tag}\n\t\t${anchor}`), "utf8");
}
