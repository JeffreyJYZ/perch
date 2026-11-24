/**
 * Observation only, injected into the throwaway worktree, never into the repo.
 * The page reports the live transcript's own scroll geometry through the logging
 * grant the app already has, so the distinctness gate can tell a real scroll from
 * a fixture that fits. It also pumps the page's existing `stateTick` once a second:
 * with `testing.activation: "none"` the webview is quiet enough that its own timer
 * can miss the parked capture. Calling the mounted tick is not a new seam — it is
 * the same mailbox drain a visible window runs. No pixels, no input, no activation.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const METRICS_FILE = "capture-metrics.js";
const SCRIPT = `// Probe-only mailbox pump and geometry report.
const say = (message) => {
  if (window.crust?.invoke) void window.crust.invoke("logging", "write", { level: "info", message });
};
window.crust?.ready?.then(async () => {
  await new Promise((done) => setTimeout(done, 2000));
  const { controls } = await import("/ui/app.js");
  let reported = false;
  let count = 0;
  const pump = setInterval(() => {
    void controls.stateTick?.tick?.();
    const node = document.getElementById("transcript");
    if (!reported && node && node.scrollHeight > 0) {
      reported = true;
      say("capture-metrics scrollHeight=" + node.scrollHeight +
        " clientHeight=" + node.clientHeight + " scrollTop=" + node.scrollTop);
    }
    count += 1;
    if (count >= 28) clearInterval(pump);
  }, 1000);
});
`;

/** Install once in the worktree's public/ tree, never in the checkout. */
export function installMetrics(worktree: string): void {
	writeFileSync(join(worktree, "public", METRICS_FILE), SCRIPT, "utf8");
	const index = join(worktree, "public", "index.html");
	const html = readFileSync(index, "utf8");
	const tag = `<script type="module" src="/${METRICS_FILE}"></script>`;
	if (html.includes(tag)) return;
	const anchor = '<script type="module" src="/ui/theme.js"></script>';
	if (!html.includes(anchor)) throw new Error("index.html has no theme script anchor");
	writeFileSync(index, html.replace(anchor, `${tag}\n\t\t${anchor}`), "utf8");
}

export type Metrics = { scrollHeight: number; clientHeight: number; scrollTop: number };

/** Read the page's own numbers from the boot log. Missing metrics are not zeros. */
export function readMetrics(logText: string): Metrics | undefined {
	const line = logText.split("\n").find((entry) => entry.includes("capture-metrics scrollHeight="));
	if (!line) return undefined;
	const height = /scrollHeight=(\d+)/.exec(line);
	const client = /clientHeight=(\d+)/.exec(line);
	const top = /scrollTop=(\d+)/.exec(line);
	if (!height || !client || !top) return undefined;
	return {
		scrollHeight: Number(height[1]),
		clientHeight: Number(client[1]),
		scrollTop: Number(top[1]),
	};
}
