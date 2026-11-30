/** The pure verdict: compare two captures and return one of the five measured states. */
import type { Capture, NodeState } from "./capture.ts";
import { REPORTED_PROPS, STYLE_PROPS, SUB_PROPS } from "./selectors.ts";

export type Delta = { prop: string; before: string; after: string };
export type Verdict =
	| "ok"
	| "no-hover"
	| "forbidden"
	| "fill-in-card"
	| "double-state"
	| "focus-only"
	| "platform-painted"
	| "not-interactive";
export type FocusResult = { before: string[]; after: string[]; delta: Delta[]; focused: boolean; visible: boolean };
export type Finding = Capture & {
	verdict: Verdict;
	reason: string;
	ownDelta: Delta[];
	changes: { key: string; delta: Delta[] }[];
	focus?: FocusResult;
	exempt?: string;
};

export function diffProps(before: string[], after: string[], props: readonly string[]): Delta[] {
	const out: Delta[] = [];
	for (let i = 0; i < Math.max(before.length, after.length); i++) {
		const prop = props[i] ?? "node";
		if (before[i] !== after[i]) out.push({ prop, before: before[i] ?? "absent", after: after[i] ?? "absent" });
	}
	return out;
}

export function diff(before: string[], after: string[]): Delta[] {
	return diffProps(before, after, STYLE_PROPS);
}

export function diffNode(before: NodeState | undefined, after: NodeState | undefined): Delta[] {
	if (!before && !after) return [];
	if (!before) return [{ prop: "node", before: "absent", after: "present" }];
	if (!after) return [{ prop: "node", before: "present", after: "absent" }];
	return diffProps(before.style, after.style, before.kind === "sub" ? SUB_PROPS : STYLE_PROPS);
}

/**
 * Pointer action, not action ownership. A `<details>` discloses on click even with no actions;
 * a focusable transcript row whose focus stop only reaches actions is inert without them.
 */
export function interactiveOf(
	el: Pick<Capture, "cls" | "role" | "hasActions" | "nativeClick" | "clickHandler" | "actionRow" | "focusable">,
): boolean {
	if (el.nativeClick || el.clickHandler || el.actionRow || el.role === "button" || el.hasActions) return true;
	if (!el.focusable) return false;
	const classes = el.cls.split(/[.\s]+/);
	return !classes.includes("tr-item") && !classes.includes("transcript");
}

export function alpha(color: string): number {
	if (color === "transparent") return 0;
	const match = color.match(/rgba?\(([^)]+)\)/);
	if (!match) return 1;
	const bits = match[1].split(",").map((bit) => bit.trim());
	return bits.length > 3 ? Number(bits[3]) : 1;
}

export function identityTransform(value: string): boolean {
	return (
		value === "none" ||
		value === "matrix(1, 0, 0, 1, 0, 0)" ||
		value === "matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)"
	);
}

/** Expand a 1–4 value border-color shorthand to top/right/bottom/left. */
export function sides(value: string): string[] {
	// Computed colours are `rgb(r, g, b)`, so a plain whitespace split cuts them in pieces.
	const parts = value.trim().match(/(?:[a-z-]+\([^)]*\))|[^\s]+/gi) ?? [];
	if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
	if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
	if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
	return parts.slice(0, 4);
}

/** A border colour only counts as a second state when the side actually paints. */
export function paintedBorderChanged(delta: Delta | undefined, widths: string[]): boolean {
	if (!delta) return false;
	const before = sides(delta.before);
	const after = sides(delta.after);
	return before.some((value, i) => value !== after[i] && parseFloat(widths[i] ?? "0") > 0);
}

export function forbidden(delta: Delta[]): string | null {
	for (const item of delta) {
		if (item.prop === "box-shadow") return "hover introduces a box-shadow";
		if (item.prop === "background-image" && /gradient/.test(item.after)) return "hover introduces a gradient background";
		if (item.prop === "transform" && !identityTransform(item.after)) return "hover introduces a transform";
	}
	return null;
}

/** Pure verdict. Exemptions are applied by the caller, which owns the report wording. */
export function classify(
	before: Capture,
	after: Pick<Capture, "own" | "pseudo" | "nodes">,
): {
	verdict: Verdict;
	reason: string;
	ownDelta: Delta[];
	changes: { key: string; delta: Delta[] }[];
} {
	const ownDelta = diff(before.own, after.own);
	const changes: { key: string; delta: Delta[] }[] = [];
	for (let i = 0; i < Math.max(before.nodes.length, after.nodes.length); i++) {
		const key = before.nodes[i]?.key ?? after.nodes[i]?.key ?? `n${i}`;
		const delta = diffNode(before.nodes[i], after.nodes[i]);
		if (delta.length) changes.push({ key, delta });
	}
	const pseudoChanged = before.pseudo.some((value, i) => value !== after.pseudo[i]);
	const feedback = ownDelta.length > 0 || changes.length > 0 || pseudoChanged;
	const all = [...ownDelta, ...changes.flatMap((item) => item.delta)];
	const bad = forbidden(all);
	if (bad) return { verdict: "forbidden", reason: bad, ownDelta, changes };
	const fill = ownDelta.find((item) => item.prop === "background-color");
	if (before.active && before.marker) {
		const addsFill = fill !== undefined && alpha(fill.before) === 0 && alpha(fill.after) > 0;
		const addsBox =
			ownDelta.some((item) => item.prop === "box-shadow") ||
			paintedBorderChanged(ownDelta.find((item) => item.prop === "border-color"), before.borderWidths);
		if (addsFill || addsBox) {
			return { verdict: "double-state", reason: "hover adds a second state over the active marker", ownDelta, changes };
		}
	}
	if (before.rowish && before.card && !before.listRow && fill && alpha(fill.before) === 0 && alpha(fill.after) > 0) {
		return { verdict: "fill-in-card", reason: `hover fills a row already inside ${before.card}`, ownDelta, changes };
	}
	if (!feedback) {
		if (!interactiveOf(before)) {
			return {
				verdict: "not-interactive",
				reason: "inert row: no disclosure, click handler, role or action holder",
				ownDelta,
				changes,
			};
		}
		if (before.nativeControl && !before.appHover) {
			return {
				verdict: "platform-painted",
				reason: "native control; no app hover rule; the platform paints hover",
				ownDelta,
				changes,
			};
		}
		return { verdict: "no-hover", reason: "app-styled control with no computed change", ownDelta, changes };
	}
	return { verdict: "ok", reason: "colour / background / border / opacity only", ownDelta, changes };
}

export const reported = (delta: Delta[]) =>
	delta.filter((item) => REPORTED_PROPS.includes(item.prop as (typeof REPORTED_PROPS)[number]));
