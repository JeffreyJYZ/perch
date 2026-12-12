/**
 * The separator rule against the real stylesheets, without booting a window. The
 * double hairline that shipped came from two rules meeting in one band: the head's
 * own closing rule and the group divider's top edge. This pins both halves of the
 * fix, so the rule and its CSS can never drift apart silently.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = (name: string): string =>
	readFileSync(new URL(`../../public/ui/${name}`, import.meta.url), "utf8");

/** Width in px for a declaration value; `var(--p-hairline)` is the 1px token. */
function widthOf(value: string): number {
	if (value.includes("--p-hairline")) return 1;
	return Number.parseFloat(value.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? "0");
}

/** Every `border-top`/`border-bottom` declaration a sheet writes, with its selector. */
function borders(text: string): { selector: string; side: "top" | "bottom"; width: number }[] {
	const out: { selector: string; side: "top" | "bottom"; width: number }[] = [];
	for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		for (const match of (body ?? "").matchAll(/border-(top|bottom):\s*([^;]+);/g)) {
			out.push({
				selector: String(selector).replace(/\s+/g, " ").trim(),
				side: match[1] as "top" | "bottom",
				width: widthOf(match[2]!),
			});
		}
	}
	return out;
}

test("the head's own rule and one group divider are the two edges a band can hold", () => {
	const compose = borders(css("settings-wave103.css"));
	const pane = borders(css("settings-wave107.css"));
	// The head closes its band in the composition sheet.
	const head = compose.filter(
		(item) => item.side === "bottom" && item.selector.includes("> .field-label") && item.width === 1,
	);
	expect(head).toHaveLength(1);
	// Exactly one divider paints a top edge on a non-first child. Its exclusion
	// list is part of the selector: the empty card's copy is not a group, and the
	// list form keeps the divider's specificity off the head cancellation's ladder.
	const dividers = pane.filter(
		(item) =>
			item.side === "top" &&
			item.selector.includes("> :not(") &&
			item.selector.includes(":first-child") &&
			item.width === 1,
	);
	expect(dividers).toHaveLength(1);
	expect(dividers[0]!.selector).toContain(".settings-empty");
});

test("wave107 cancels the first group's top edge after every head shape the pane paints", () => {
	const sheet = css("settings-wave107.css");
	const cancels = borders(sheet).filter((item) => item.side === "top" && item.width === 0);
	expect(cancels.length).toBeGreaterThanOrEqual(2);
	// The pane paints a head as `.field-label`, `.label` or `h3.field-label`; a shape
	// left out of this selector doubles the rule on whichever section uses it.
	const selector = cancels.find((item) => item.selector.includes(".field-label +"))!.selector;
	for (const head of [".field-label +", ".label +", "h3.field-label +"]) {
		expect(selector, `${head} must be cancelled`).toContain(head);
	}
	// And the cancellation must not reach a control's own box.
	expect(selector).toContain(":not(input)");
	expect(selector).toContain(":not(select)");
	expect(selector).toContain(":not(button)");
	expect(selector).toContain(":not(textarea)");
	// The enabled-models group label is not a head: both of its edges are
	// cancelled, so the divider above and the head band below cannot double.
	const label = borders(sheet).filter((item) =>
		item.selector.includes("> .settings-models > h3.field-label"),
	);
	expect(label.map((item) => item.side).sort()).toEqual(["bottom", "top"]);
	expect(label.every((item) => item.width === 0)).toBe(true);
});

test("only wave93's list rows still draw a bottom divider, and never a head band", () => {
	const wave93 = borders(css("settings-wave93.css"));
	// A list-row divider is a row's own edge inside a card, never a head's closing rule.
	const rows = wave93.filter((item) => item.side === "bottom" && item.width === 1);
	expect(rows.length).toBeGreaterThan(0);
	for (const row of rows) {
		expect(row.selector).not.toContain("> .field-label");
		expect(row.selector).not.toContain("> .label");
	}
});
