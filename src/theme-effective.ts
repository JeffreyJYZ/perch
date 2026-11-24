/**
 * The dev override seen by the two page-facing reads (`settings.get`, `ui.state`).
 * The generated boot script sets first paint; this keeps the bridge's later reads
 * from reverting it to the stored preference. Never set in a built bundle.
 */
import type { Theme } from "./theme-seam.ts";

let forced: Theme | undefined;

export function setForcedTheme(theme?: Theme): void {
	forced = theme;
}

export function effectiveTheme(stored: string): Theme {
	if (forced) return forced;
	return stored === "light" || stored === "dark" ? stored : "dark";
}

/** Tests isolate the module singleton; the app never resets it. */
export function clearForcedTheme(): void {
	forced = undefined;
}
