/**
 * The "exactly one separator" rule. A settings section head draws the hairline
 * that closes its band; the first content row below it must not draw a second.
 * Two 1px rules 12px apart are invisible to every other rule here: each is a
 * legal hairline, each sits inside its own container, and each is on the 4px
 * grid — so only a count of the rules inside that band can see the doubling.
 *
 * Sections and heads are found the way the pane's own nav finds them
 * (`settings-index-sections.js`): form direct children that are a <section>,
 * carry `section-*`, or end in `-pane`; then the first heading plus any h3
 * subheading. Every entry a nav can paint is therefore a band this rule counts.
 */
import { GRID_TOL } from "./constants.ts";
import { label, type ElementRecord, type Violation } from "./dump.ts";
import { sides } from "./styles.ts";

/** A control's own box edge is not a separator; only a container draws one. */
const CONTROLS = new Set(["input", "select", "button", "textarea", "option"]);
const HEAD_TAGS = /^(label|h[1-6])$/;
/** A hairline's centre sits half its width inside the edge it is drawn on. */
const RULE_TOL = 0.75;
/** A container rule spans the section's content box; an inset pill's does not. */
const EDGE_TOL = 2;

/**
 * A dump that never carried the border keys cannot measure this rule. Measured
 * nothing must never read as measured zero: the caller turns this into a harness
 * failure, because a silent pass is worse than a missing check.
 */
export const SEPARATOR_KEY = "borderBottomWidth";

/** One head band: the nav label it belongs to and the rules counted inside it. */
export type SectionRules = { section: string; rules: number; at: string };

export type SeparatorMeasure = {
	/** Section roots on the settings form; zero on any other surface. */
	sections: number;
	/** Heads whose band could be counted (a heading and a row below it both exist). */
	banded: number;
	perSection: SectionRules[];
	/** Section roots with no band to count, named so a gap is never silent. */
	skipped: string[];
	violations: Violation[];
	/** The dump carried no border keys, so this rule could not run at all. */
	unmeasurable: boolean;
};

/** The dump must carry the border keys, or this rule is silently measuring nothing. */
export function dumpHasBorders(rows: ElementRecord[]): boolean {
	return rows.some((row) => typeof row.style?.[SEPARATOR_KEY] === "string");
}

/** The pane's own root predicate, shared with its nav, so both see the same sections. */
export function isSectionRoot(row: { tag: string; id: string; classes: string[] }): boolean {
	return (
		row.tag === "section" ||
		row.id.startsWith("section-") ||
		row.classes.some((name) => name.endsWith("-pane"))
	);
}

const isHeading = (row: ElementRecord): boolean =>
	HEAD_TAGS.test(row.tag) && row.classes.some((name) => name === "label" || name === "field-label");

const isSettingsForm = (row: ElementRecord): boolean =>
	row.tag === "form" && row.classes.includes("settings");

/** Every descendant of one row, in document order; `i` is stable dump identity. */
function subtree(childrenOf: Map<number, ElementRecord[]>, root: number): ElementRecord[] {
	const out: ElementRecord[] = [];
	const walk = (i: number): void => {
		for (const kid of childrenOf.get(i) ?? []) {
			out.push(kid);
			walk(kid.i);
		}
	};
	walk(root);
	return out;
}

/** The first heading plus any h3 subheading, the same set the nav paints. */
function headsOf(inside: ElementRecord[]): ElementRecord[] {
	const out: ElementRecord[] = [];
	for (const row of inside) {
		if (!isHeading(row)) continue;
		if (!out.length || row.tag === "h3") out.push(row);
	}
	return out;
}

/** True for the head itself and anything nested inside it. */
function insideOf(
	row: ElementRecord,
	childrenOf: Map<number, ElementRecord[]>,
	root: ElementRecord,
): boolean {
	if (row.i === root.i) return true;
	return (childrenOf.get(root.i) ?? []).some((kid) => insideOf(row, childrenOf, kid));
}

/** Every painted horizontal hairline a non-control container draws on its own edges. */
function rulesOf(row: ElementRecord, contentLeft: number, contentWidth: number): number[] {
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
function merge(y: number[]): number[] {
	const sorted = [...y].sort((a, b) => a - b);
	const out: number[] = [];
	for (const value of sorted) {
		if (out.length && Math.abs(out[out.length - 1]! - value) <= RULE_TOL) continue;
		out.push(value);
	}
	return out;
}

/** Count one head's separators, or nothing when no content row sits below it. */
function band(
	root: ElementRecord,
	inside: ElementRecord[],
	head: ElementRecord,
	childrenOf: Map<number, ElementRecord[]>,
): number[] | undefined {
	const pad = sides(root.style.padding);
	const contentLeft = root.rect.x + pad[3];
	const contentWidth = root.rect.w - pad[3] - pad[1];
	const below = inside.filter(
		(row) =>
			!insideOf(row, childrenOf, head) &&
			row.rect.y >= head.rect.bottom - GRID_TOL &&
			row.rect.h > 0,
	);
	if (!below.length) return undefined;
	const firstTop = Math.min(...below.map((row) => row.rect.y));
	const lines: number[] = [];
	for (const row of inside) {
		for (const y of rulesOf(row, contentLeft, contentWidth)) {
			if (y >= head.rect.bottom - RULE_TOL && y <= firstTop + RULE_TOL) lines.push(y);
		}
	}
	return merge(lines);
}

export function measureSeparators(
	surface: string,
	theme: string,
	rows: ElementRecord[],
): SeparatorMeasure {
	const violations: Violation[] = [];
	const perSection: SectionRules[] = [];
	const skipped: string[] = [];
	const forms = rows.filter(isSettingsForm);
	if (!forms.length) return { sections: 0, banded: 0, perSection, skipped, violations, unmeasurable: false };
	const childrenOf = new Map<number, ElementRecord[]>();
	for (const row of rows) {
		childrenOf.set(row.parent, [...(childrenOf.get(row.parent) ?? []), row]);
	}
	const formIds = new Set(forms.map((form) => form.i));
	const roots = rows.filter((row) => isSectionRoot(row) && formIds.has(row.parent));
	let banded = 0;
	for (const root of roots) {
		const inside = subtree(childrenOf, root.i);
		const stub = root.id.replace(/^section-/, "") || root.classes[0] || "section";
		const heads = headsOf(inside);
		if (!heads.length) skipped.push(stub);
		for (const head of heads) {
			const lines = band(root, inside, head, childrenOf);
			if (!lines) {
				// No row below the head: a label that wraps its own control (Language)
				// is one row, so there is no band to divide. Named, never silently passed.
				skipped.push(head.text.trim() || stub);
				continue;
			}
			banded += 1;
			const name = head.text.trim() || stub;
			const at = lines.map((y) => y.toFixed(1)).join(", ");
			perSection.push({ section: name, rules: lines.length, at });
			if (lines.length <= 1) continue;
			violations.push({
				surface,
				theme,
				element: `${label(head)}${root.id ? ` in #${root.id}` : ""}`,
				rule: "separator",
				measured: `${lines.length} rules between the head and the first row at ${at}`,
				expected: "exactly one separator between a head and its first content row",
			});
		}
	}
	return { sections: roots.length, banded, perSection, skipped, violations, unmeasurable: false };
}
