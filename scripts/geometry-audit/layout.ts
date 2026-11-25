/** Grid, alignment, spacing, overflow, hit-target and clipping rules over one dump. */
import { GRID, GRID_EDGE_TOL, GRID_EXCEPTIONS, GRID_TOL, HIT, SPACE_TOKENS, TOL } from "./constants.ts";
import { hiddenSubtree, indexRows, label, notATarget, type ElementRecord, type Violation } from "./dump.ts";

const num = (value: string | undefined): number => Number.parseFloat(value ?? "");
const fixed = (value: number): string => value.toFixed(2).replace(/\.00$/, "");
const multiple = (value: number): boolean => Math.abs(value / GRID - Math.round(value / GRID)) <= GRID_TOL / GRID;
const allowedGrid = (value: number): boolean =>
	multiple(value) || GRID_EXCEPTIONS.some((entry) => Math.abs(value - entry.value) <= GRID_TOL);
const inTokens = (value: number): boolean => SPACE_TOKENS.some((token) => Math.abs(value - token) <= TOL);

/** Expand a CSS shorthand into [top, right, bottom, left]; "normal" has no sides. */
export function sides(value: string | undefined): number[] {
	const parts = (value ?? "").split(/\s+/).map(Number.parseFloat).filter(Number.isFinite);
	if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
	if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
	if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
	return parts.length === 4 ? parts : [0, 0, 0, 0];
}

const INTERACTIVE_TAGS = new Set(["button", "a", "input", "select", "textarea"]);
const INTERACTIVE_ROLES = new Set(["button", "tab", "checkbox", "switch", "menuitem", "link"]);
const BLOCK_CONTAINERS = new Set(["block", "flex", "grid", "flow-root", "list-item", "table", "table-cell"]);
const COLUMN_IDS = new Set(["transcript", "session-pane", "file-pane", "sources-pane", "settings", "pane-host", "home-host"]);
const COLUMN_CLASSES = new Set(["main", "rail-pane"]);

function interactive(row: ElementRecord): boolean {
	return (
		INTERACTIVE_TAGS.has(row.tag) ||
		INTERACTIVE_ROLES.has(row.role.toLowerCase()) ||
		row.classes.some((item) => /(?:^|-)(?:btn|button|tab|icon|chip|send|attach)(?:$|-)/.test(item.toLowerCase()))
	);
}

function targetable(byId: Map<number, ElementRecord>, row: ElementRecord): boolean {
	return (
		interactive(row) &&
		!hiddenSubtree(byId, row.i) &&
		!notATarget(row) &&
		row.style.visibility !== "hidden"
	);
}

function isColumn(row: ElementRecord): boolean {
	return COLUMN_IDS.has(row.id) || row.classes.some((item) => COLUMN_CLASSES.has(item));
}

/** Old viewport-grid proxy, kept only to publish the before/after count in the report. */
export function gridEdgeBefore(rows: ElementRecord[]): number {
	let count = 0;
	for (const row of rows) {
		if (!row.text || row.rect.w < 20) continue;
		if (!multiple(row.rect.x)) count += 1;
		if (!multiple(row.rect.right)) count += 1;
	}
	return count;
}

function groups(rows: ElementRecord[]): ElementRecord[][] {
	const map = new Map<number, ElementRecord[]>();
	for (const row of rows) {
		const list = map.get(row.parent) ?? [];
		list.push(row);
		map.set(row.parent, list);
	}
	return [...map.values()];
}

function report(violations: Violation[], surface: string, theme: string, row: ElementRecord, rule: string, measured: string, expected: string): void {
	violations.push({ surface, theme, element: label(row), rule, measured, expected });
}

/** One group's sibling gaps: one token, repeated, or the measured mismatch. */
function rhythm(list: ElementRecord[]): { measured: string; expected: string } | undefined {
	const vertical = Math.max(...list.map((row) => Math.abs(row.rect.x - list[0].rect.x))) <= TOL;
	const sorted = [...list].sort((a, b) => (vertical ? a.rect.y - b.rect.y : a.rect.x - b.rect.x));
	const gaps: number[] = [];
	for (let i = 1; i < sorted.length; i += 1) {
		const before = vertical ? sorted[i - 1].rect.bottom : sorted[i - 1].rect.right;
		const after = vertical ? sorted[i].rect.y : sorted[i].rect.x;
		const gap = after - before;
		if (gap >= -TOL) gaps.push(Math.round(gap));
	}
	if (gaps.length < 2) return undefined;
	const tokens = gaps.every(inTokens);
	const equal = Math.max(...gaps) - Math.min(...gaps) <= TOL;
	if (tokens && equal) return undefined;
	return {
		measured: `gaps ${gaps.join(", ")}`,
		expected: tokens ? "one repeated gap in the group" : `space tokens [${SPACE_TOKENS.join(", ")}]`,
	};
}

export function layoutRules(surface: string, theme: string, rows: ElementRecord[]): Violation[] {
	const out: Violation[] = [];
	const byId = indexRows(rows);
	for (const row of rows) {
		for (const key of ["padding", "margin", "gap"]) {
			for (const value of sides(row.style[key])) {
				if (!allowedGrid(value)) report(out, surface, theme, row, "grid", `${key} ${fixed(value)}px`, "multiple of 4px or named exception");
			}
		}
		const parent = row.parent >= 0 ? byId.get(row.parent) : undefined;
		// Block children of a content column align to that column's own content box.
		// Inline text runs inside a centred container are not columns and are skipped.
		if (parent && isColumn(parent) && BLOCK_CONTAINERS.has((row.style.display ?? "").trim().toLowerCase()) && row.rect.w >= 20) {
			const pad = sides(parent.style.padding);
			const left = parent.rect.x + pad[3];
			const right = parent.rect.right - pad[1];
			if (Math.abs(row.rect.x - left) > GRID_EDGE_TOL)
				report(out, surface, theme, row, "grid-edge", `left ${fixed(row.rect.x)}px vs ${fixed(left)}px`, `column edge +/-${GRID_EDGE_TOL}px`);
			if (Math.abs(row.rect.right - right) > GRID_EDGE_TOL)
				report(out, surface, theme, row, "grid-edge", `right ${fixed(row.rect.right)}px vs ${fixed(right)}px`, `column edge +/-${GRID_EDGE_TOL}px`);
		}
		const scroll = (key: "w" | "h", client: "cw" | "ch", axis: "X" | "Y") => {
			const overflow = row.style[`overflow${axis}`] ?? row.style.overflow ?? "visible";
			const ellipsis = /ellipsis/.test(row.style.textOverflow ?? "");
			if (row.scroll[key] > row.scroll[client] + 1 && !/(auto|scroll)/.test(overflow) && !ellipsis)
				report(out, surface, theme, row, "overflow", `${axis} scroll ${row.scroll[key]} > client ${row.scroll[client]}`, "scrollable or ellipsis");
		};
		scroll("w", "cw", "X");
		scroll("h", "ch", "Y");
		if (targetable(byId, row) && (row.rect.w < HIT || row.rect.h < HIT))
			report(out, surface, theme, row, "hit-target", `${fixed(row.rect.w)}x${fixed(row.rect.h)}`, `>= ${HIT}x${HIT}`);
		if (!parent || /(absolute|fixed)/.test(row.style.position ?? "")) continue;
		const pad = sides(parent.style.padding);
		const left = parent.rect.x + pad[3];
		const right = parent.rect.right - pad[1];
		const top = parent.rect.y + pad[0];
		const bottom = parent.rect.bottom - pad[2];
		const clipX = /(hidden|clip|auto|scroll)/.test(`${parent.style.overflowX ?? ""} ${parent.style.overflow ?? ""}`);
		const clipY = /(hidden|clip|auto|scroll)/.test(`${parent.style.overflowY ?? ""} ${parent.style.overflow ?? ""}`);
		if ((clipX && (row.rect.x < left - TOL || row.rect.right > right + TOL)) ||
			(clipY && (row.rect.y < top - TOL || row.rect.bottom > bottom + TOL)))
			report(out, surface, theme, row, "clipping", `child [${fixed(row.rect.x)},${fixed(row.rect.right)}] x [${fixed(row.rect.y)},${fixed(row.rect.bottom)}] vs content [${fixed(left)},${fixed(right)}] x [${fixed(top)},${fixed(bottom)}]`, "inside parent content box");
		if (parent.scroll.h > parent.scroll.ch + 1 && /(hidden|clip)/.test(`${parent.style.overflowY ?? ""} ${parent.style.overflow ?? ""}`))
			report(out, surface, theme, parent, "clipping-fixed", `scrollHeight ${parent.scroll.h} vs clientHeight ${parent.scroll.ch}`, "no clipped taller child");
	}
	for (const list of groups(rows)) {
		const sorted = [...list].sort((a, b) => a.rect.y - b.rect.y);
		for (let i = 1; i < sorted.length; i += 1) {
			const a = sorted[i - 1];
			const b = sorted[i];
			if (!targetable(byId, a) || !targetable(byId, b) || a.align || b.align) continue;
			const overlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.y, b.rect.y);
			const half = Math.min(a.rect.h, b.rect.h) / 2;
			if (overlap < half) continue;
			const diff = Math.abs(a.rect.y + a.rect.h / 2 - (b.rect.y + b.rect.h / 2));
			if (diff > TOL) report(out, surface, theme, b, "alignment", `centre delta ${fixed(diff)}px`, "shared row centre line");
		}
		const gap = rhythm(list);
		if (gap) report(out, surface, theme, list[0], "spacing", gap.measured, gap.expected);
	}
	return out;
}
