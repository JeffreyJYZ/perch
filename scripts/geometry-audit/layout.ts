/** Grid, alignment, spacing, overflow, hit-target and clipping rules over one dump. */
import { overflowAncestor, outsideContentBox } from "./clipping.ts";
import { GRID, GRID_EDGE_TOL, GRID_EXCEPTIONS, GRID_TOL, HIT, SPACE_TOKENS, TOL } from "./constants.ts";
import { hiddenSubtree, indexRows, label, notATarget, type ElementRecord, type Violation } from "./dump.ts";
import { marginVerdict } from "./margins.ts";
import { sides } from "./styles.ts";

export { sides };

const num = (value: string | undefined): number => Number.parseFloat(value ?? "");
const fixed = (value: number): string => value.toFixed(2).replace(/\.00$/, "");
const multiple = (value: number): boolean => Math.abs(value / GRID - Math.round(value / GRID)) <= GRID_TOL / GRID;
const allowedGrid = (value: number): boolean =>
	multiple(value) || GRID_EXCEPTIONS.some((entry) => Math.abs(value - entry.value) <= GRID_TOL);
const inTokens = (value: number): boolean => SPACE_TOKENS.some((token) => Math.abs(value - token) <= TOL);

const INTERACTIVE_TAGS = new Set(["button", "input", "select", "textarea"]);
const INTERACTIVE_ROLES = new Set(["button", "link", "tab", "menuitem", "option", "checkbox"]);
const BLOCK_CONTAINERS = new Set(["block", "flex", "grid", "flow-root", "list-item", "table", "table-cell"]);
const COLUMN_IDS = new Set(["transcript", "session-pane", "file-pane", "sources-pane", "settings", "pane-host", "home-host"]);
const COLUMN_CLASSES = new Set(["main", "rail-pane"]);
const LAYOUT_DISPLAYS = new Set(["block", "flex", "grid", "inline-flex", "inline-grid"]);

/** Same tag + role + first non-state class means the same kind of child. */
function kind(row: ElementRecord): string {
	const family = row.classes.find((item) => !/^(is-|has-)/.test(item))?.replace(/-\d+$/, "") ?? "";
	return `${row.tag}|${row.role}|${family}`;
}

function layoutBoxes(list: ElementRecord[]): ElementRecord[] {
	return list.filter((item) => LAYOUT_DISPLAYS.has((item.style.display ?? "").trim().toLowerCase()));
}

/** Mixed-kind sibling groups are bucketed, not scored: their gaps are section boundaries. */
export function spacingMixedCount(rows: ElementRecord[]): number {
	return groups(rows).reduce((count, list) => {
		const boxes = layoutBoxes(list);
		return count + (boxes.length >= 2 && new Set(boxes.map(kind)).size > 1 ? 1 : 0);
	}, 0);
}

/** Only the control itself is a target; its spans, svgs and labels never are. */
function interactive(row: ElementRecord): boolean {
	if (row.tag === "a") return Boolean(row.href);
	if (INTERACTIVE_TAGS.has(row.tag)) return true;
	if (INTERACTIVE_ROLES.has(row.role.toLowerCase())) return true;
	const tabindex = row.tabindex.trim();
	return tabindex !== "" && tabindex !== "-1";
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
			if (key === "margin" && marginVerdict(row) !== "literal") continue;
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
		const ancestor = overflowAncestor(byId, row);
		if (ancestor?.kind === "clip" && outsideContentBox(ancestor.row, row)) {
			const box = ancestor.row;
			const pad = sides(box.style.padding);
			report(out, surface, theme, row, "clipping", `child [${fixed(row.rect.x)},${fixed(row.rect.right)}] x [${fixed(row.rect.y)},${fixed(row.rect.bottom)}] vs content [${fixed(box.rect.x + pad[3])},${fixed(box.rect.right - pad[1])}] x [${fixed(box.rect.y + pad[0])},${fixed(box.rect.bottom - pad[2])}]`, "inside clipping ancestor content box");
		}
		if (row.scroll.h > row.scroll.ch + 1 && /(hidden|clip)/.test(`${row.style.overflowY ?? ""} ${row.style.overflow ?? ""}`))
			report(out, surface, theme, row, "clipping-fixed", `scrollHeight ${row.scroll.h} vs clientHeight ${row.scroll.ch}`, "no clipped taller child");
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
		const boxes = layoutBoxes(list);
		if (boxes.length < 2 || new Set(boxes.map(kind)).size > 1) continue;
		const gap = rhythm(boxes);
		if (gap) {
			const owner = byId.get(boxes[0].parent) ?? boxes[0];
			report(out, surface, theme, owner, "spacing", gap.measured, gap.expected);
		}
	}
	return out;
}
