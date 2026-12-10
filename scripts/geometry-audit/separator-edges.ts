/**
 * Painted-edge helpers for the separator rule: which rows draw a hairline on a section's
 * content edges, and how coincident rules merge into one line. Split out of `separators.ts`
 * to keep both files under the line cap; the rule itself lives there.
 */
import type { ElementRecord } from "./dump.ts";

/** A control's own box edge is not a separator; only a container draws one. */
const CONTROLS = new Set(["input", "select", "button", "textarea", "option"]);

/** A hairline's centre sits half its width inside the edge it is drawn on. */
export const RULE_TOL = 0.75;
/** A container rule spans the section's content box; an inset pill's does not. */
const EDGE_TOL = 2;

/** Every painted horizontal hairline a non-control container draws on its own edges. */
export function rulesOf(row: ElementRecord, contentLeft: number, contentWidth: number): number[] {
	if (CONTROLS.has(row.tag)) return [];
	if (row.rect.w < contentWidth - EDGE_TOL) return [];
	if (Math.abs(row.rect.x - contentLeft) > EDGE_TOL) return [];
	const out: number[] = [];
	const top = Number.parseFloat(row.style.borderTopWidth ?? "");
	const bottom = Number.parseFloat(row.style.borderBottomWidth ?? "");
	// An unread key is not a zero-width border: the dump is older than this rule.
	if (Number.isNaN(top) || Number.isNaN(bottom)) return [];
	const painted = (style: string | undefined): boolean => (style ?? "none") !== "none";
	if (top > 0 && painted(row.style.borderTopStyle)) out.push(row.rect.y + top / 2);
	if (bottom > 0 && painted(row.style.borderBottomStyle)) out.push(row.rect.bottom - bottom / 2);
	return out;
}

/** Rules merged where two boxes paint the same edge; a doubled edge is one line. */
export function merge(y: number[]): number[] {
	const sorted = [...y].sort((a, b) => a - b);
	const out: number[] = [];
	for (const value of sorted) {
		if (out.length && Math.abs(out[out.length - 1]! - value) <= RULE_TOL) continue;
		out.push(value);
	}
	return out;
}
