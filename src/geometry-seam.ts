/**
 * Dev-only geometry dump seam. `PERCH_GEOMETRY=1` parks one page action after the
 * surface has drawn; a built bundle carries the marker and parks nothing. The page
 * walks its own DOM and writes one JSON line per element through `logging.write`.
 */
import { builtBundleMarker } from "./bundle.ts";
import { push } from "./ui-state.ts";

export const GEOMETRY_ENV = "PERCH_GEOMETRY";
export const GEOMETRY_ACTION = "geometry.dump";

/** The page's mailbox, kept in the same shape the other seams use. */
type Enqueue = (action: string, args?: Record<string, unknown>) => unknown;

/**
 * Park exactly one dump action. Injectable timers, enqueue and execPath so the
 * guard is testable without launching anything. Non-"1" values arm nothing.
 */
export function parkGeometry(
	enabled: string | undefined,
	enqueue: Enqueue = push,
	delay = 1500,
	timers: { setTimeout: (fn: () => void, ms?: number) => unknown } = globalThis,
	execPath: string = process.execPath,
): void {
	if (enabled !== "1" || builtBundleMarker(execPath)) return;
	timers.setTimeout(() => enqueue(GEOMETRY_ACTION), delay);
}
