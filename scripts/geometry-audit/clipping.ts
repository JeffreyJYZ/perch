/** Scroll containers let children leave the viewport; overflow:hidden ancestors clip. */
import { TOL } from "./constants.ts";
import type { ElementRecord } from "./dump.ts";
import { sides } from "./styles.ts";

export type OverflowAncestor = { kind: "scroll" | "clip"; row: ElementRecord };

export function overflowKind(style: Record<string, string>): "scroll" | "clip" | undefined {
	const x = (style.overflowX ?? style.overflow ?? "").toLowerCase();
	const y = (style.overflowY ?? style.overflow ?? "").toLowerCase();
	if (/(auto|scroll)/.test(x) || /(auto|scroll)/.test(y)) return "scroll";
	if (/(hidden|clip)/.test(x) || /(hidden|clip)/.test(y)) return "clip";
	return undefined;
}

/** Nearest ancestor that either scrolls or clips; a scroll container wins over a clip above it. */
export function overflowAncestor(byId: Map<number, ElementRecord>, row: ElementRecord): OverflowAncestor | undefined {
	let cursor = row.parent;
	const seen = new Set<number>();
	while (cursor >= 0 && !seen.has(cursor)) {
		seen.add(cursor);
		const ancestor = byId.get(cursor);
		if (!ancestor) return undefined;
		const kind = overflowKind(ancestor.style);
		if (kind) return { kind, row: ancestor };
		if (/(absolute|fixed)/.test((row.style.position ?? "").toLowerCase())) return undefined;
		cursor = ancestor.parent;
	}
	return undefined;
}

export function outsideContentBox(ancestor: ElementRecord, row: ElementRecord): boolean {
	const pad = sides(ancestor.style.padding);
	const left = ancestor.rect.x + pad[3];
	const right = ancestor.rect.right - pad[1];
	const top = ancestor.rect.y + pad[0];
	const bottom = ancestor.rect.bottom - pad[2];
	return (
		row.rect.x < left - TOL ||
		row.rect.right > right + TOL ||
		row.rect.y < top - TOL ||
		row.rect.bottom > bottom + TOL
	);
}

/** Children past a scroll container are visible by scrolling, not a clipping defect. */
export function scrollOverflowCount(rows: ElementRecord[]): number {
	const byId = new Map(rows.map((row) => [row.i, row]));
	let count = 0;
	for (const row of rows) {
		const ancestor = overflowAncestor(byId, row);
		if (ancestor?.kind === "scroll" && outsideContentBox(ancestor.row, row)) count += 1;
	}
	return count;
}
