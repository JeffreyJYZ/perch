import { builtBundleMarker } from "./bundle.ts";

/**
 * The occlusion raise is a dev probe only: a capture env must be present and the process
 * must not be a built bundle. The resulting flag rides with the parked action, so the page
 * can raise the window immediately before `window.capture` and never in a shipped app.
 */
export type CaptureProbe = { path: string; probe: true };

export function captureProbe(
	path: string | undefined,
	execPath: string = process.execPath,
): CaptureProbe | undefined {
	if (!path || builtBundleMarker(execPath)) return undefined;
	return { path, probe: true };
}
