import { builtBundleMarker } from "./bundle.ts";

/**
 * The occlusion raise is a dev probe only: a capture env must be present and the process
 * must not be a built bundle. The resulting flag rides with the parked action, so the page
 * can raise the window immediately before `window.capture` and never in a shipped app.
 */
export type CaptureProbe = { path: string; probe: true; ready?: string; readyBudgetMs?: number };

/**
 * `ready` is a page selector the probe waits for before it captures. A surface whose
 * content arrives on an async answer can otherwise be photographed before its first
 * paint. `readyBudgetMs` extends the page's 8s wall-clock wait for a state that lands later.
 */
export function captureProbe(
	path: string | undefined,
	execPath: string = process.execPath,
	ready?: string,
	readyBudgetMs?: number,
): CaptureProbe | undefined {
	if (!path || builtBundleMarker(execPath)) return undefined;
	if (ready && typeof readyBudgetMs === "number" && Number.isFinite(readyBudgetMs) && readyBudgetMs > 0) {
		return { path, probe: true, ready, readyBudgetMs };
	}
	return ready ? { path, probe: true, ready } : { path, probe: true };
}
