/** The matrix either measured every selected row, or says in one line which ones it did not. */
import type { Surface } from "../capture-surfaces/surfaces.ts";
import type { SurfaceRun } from "./report.ts";

export type Coverage = {
	measured: number;
	expected: number;
	/** Selected rows with no run, in matrix order. */
	missing: string[];
	/** Last row that did report, so a stall names the surface it stopped on. */
	last: string;
};

/** A surface is keyed by `name`; a run is keyed by `surface`. Same row, two shapes. */
const key = (name: string, theme: string): string => `${name}-${theme}`;

/** Only selected surfaces count; the `<probe>` failure row is never coverage. */
export function coverage(
	runs: SurfaceRun[],
	surfaces: Pick<Surface, "name" | "theme">[],
): Coverage {
	const order = surfaces.map((surface) => key(surface.name, surface.theme));
	const reported = new Set(
		runs.filter((run) => run.surface !== "<probe>").map((run) => key(run.surface, run.theme)),
	);
	const missing = order.filter((name) => !reported.has(name));
	const last = [...order].reverse().find((name) => reported.has(name)) ?? "none";
	return { measured: order.length - missing.length, expected: order.length, missing, last };
}

/** Empty when complete. Otherwise the reason a run must not exit zero on. */
export function incompleteReason(gap: Coverage): string {
	if (!gap.missing.length) return "";
	const shown = gap.missing.slice(0, 4).join(", ");
	const rest = gap.missing.length > 4 ? ` +${gap.missing.length - 4} more` : "";
	return `incomplete: ${gap.measured}/${gap.expected} rows, last surface ${gap.last}; missing ${shown}${rest}`;
}
