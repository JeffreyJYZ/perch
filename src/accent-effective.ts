/**
 * The dev accent seen by the two page-facing reads (`settings.get`, `ui.state`).
 * The generated boot script sets first paint; this keeps later reads from reverting
 * to the stored choice. Never set in a built bundle.
 */
import type { Accent, AccentChoice } from "./protocol.ts";

let forced: Accent | undefined;

export function setForcedAccent(accent?: Accent): void {
	forced = accent;
}

export function effectiveAccent(stored: AccentChoice): AccentChoice {
	if (forced) return forced;
	return stored;
}

/** Tests isolate the module singleton; the app never resets it. */
export function clearForcedAccent(): void {
	forced = undefined;
}
