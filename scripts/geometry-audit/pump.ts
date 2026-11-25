/**
 * Worktree-only mailbox pump, the same idea as capture-surfaces/metrics.ts.
 * With `testing.activation: "none"` the hidden webview's own timer can miss a parked
 * action; calling the mounted tick drains the mailbox the visible window would drain.
 * app.js boots asynchronously, so the tick may appear only after the import resolves.
 * No pixels, no input, no activation, and no change to the checkout.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const PUMP_FILE = "geometry-pump.js";

const SCRIPT = `// Probe-only: drain the same mailbox the window's own tick drains.
window.crust?.ready?.then(async () => {
  const { controls } = await import("/ui/app.js");
  let attempts = 0;
  const pump = setInterval(() => {
    if (controls.stateTick) void controls.stateTick.tick();
    attempts += 1;
    if (attempts >= 90) clearInterval(pump);
  }, 500);
}).catch(() => {});
`;

/** Install once in the worktree's public/ tree, never in the checkout. */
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
