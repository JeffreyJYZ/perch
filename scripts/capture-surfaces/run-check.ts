/**
 * The run-level checks that belong to the whole matrix rather than one frame: a
 * byte-identical pair, an undeclared `no-seam`, and a destination that no longer
 * holds the bytes the run proved. Kept out of the entry so it stays under the cap.
 */
import { auditLanded } from "./frame-copy.ts";
import { undeclaredNoSeam } from "./failure.ts";
import { DISTINCT, SURFACES } from "./surfaces.ts";
import type { Row } from "./util.ts";

/** Surfaces the table declares an intentional reason for; their non-frame is honest. */
const DECLARED = new Set(SURFACES.filter((surface) => surface.noSeam).map((surface) => surface.name));

/** A transcript that fits its viewport cannot differ between top and bottom. */
function fitsViewport(rows: Row[]): boolean {
	const top = rows.find((row) => row.surface === "transcript");
	return Boolean(top?.metrics && top.metrics.scrollHeight <= top.metrics.clientHeight);
}

export async function runFailures(rows: Row[]): Promise<string[]> {
	const failures: string[] = [];
	const fits = fitsViewport(rows);
	const distinct = rows.filter(
		(row) => row.hash && DISTINCT.includes(row.surface) && !fits,
	);
	for (let i = 0; i < distinct.length; i += 1) {
		for (let j = i + 1; j < distinct.length; j += 1) {
			if (distinct[i]!.hash === distinct[j]!.hash) {
				failures.push(`${distinct[i]!.surface}/${distinct[i]!.theme} and ${distinct[j]!.surface}/${distinct[j]!.theme} byte-identical`);
			}
		}
	}
	// A light/dark pair that is byte-identical is only honest when the table declares why.
	const declaredInvariant = new Set(
		SURFACES.filter((surface) => surface.themeInvariant).map((surface) => surface.name),
	);
	for (const name of new Set(rows.map((row) => row.surface))) {
		const light = rows.find((row) => row.surface === name && row.theme === "light");
		const dark = rows.find((row) => row.surface === name && row.theme === "dark");
		if (light?.hash && dark?.hash && light.hash === dark.hash && !declaredInvariant.has(name)) {
			failures.push(`${name}: light and dark frames byte-identical`);
		}
	}
	failures.push(...undeclaredNoSeam(rows, DECLARED));
	failures.push(...(await auditLanded(rows)));
	return failures;
}

/** The note a run prints when the transcript fits, instead of a false bottom frame. */
export function fitsNote(rows: Row[]): string | undefined {
	const top = rows.find((row) => row.surface === "transcript");
	if (!fitsViewport(rows) || !top?.metrics) return undefined;
	return `fits-viewport (scrollHeight=${top.metrics.scrollHeight} clientHeight=${top.metrics.clientHeight})`;
}
