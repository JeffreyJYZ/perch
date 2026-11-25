/** Only authored literal margins are grid-eligible; `auto`/calc offsets are not. */
import { GRID_TOL } from "./constants.ts";
import type { ElementRecord } from "./dump.ts";
import { sides } from "./styles.ts";

export type MarginVerdict = "literal" | "computed-offset" | "undeclared";

export function marginVerdict(row: ElementRecord): MarginVerdict {
	const authored = (row.authoredMargin ?? "").trim();
	if (!authored) return "undeclared";
	if (/(auto|%|calc\(|var\()/i.test(authored)) return "computed-offset";
	return "literal";
}

function offGrid(row: ElementRecord): boolean {
	return sides(row.style.margin).some(
		(value) => Math.abs(value / 4 - Math.round(value / 4)) > GRID_TOL / 4,
	);
}

/** Rows bucketed out of the score because their margin is a computed offset. */
export function computedOffsetCount(rows: ElementRecord[]): number {
	return rows.filter((row) => marginVerdict(row) === "computed-offset" && offGrid(row)).length;
}
