// Layout contract for the details modal. The rules themselves are the check:
// no app launch, no layout DOM, no network. Read the CSS as text.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./session-details.css", import.meta.url), "utf8");

function blocks(text) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
}

function rule(selector) {
	const hit = blocks(CSS).find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

test("the modal is a 640px box with 24px padding and 12px gaps", () => {
	const dialog = rule("dialog.session-details-dialog");
	expect(dialog).toContain("width: min(640px, calc(100vw - 48px))");
	const open = rule("dialog.session-details-dialog[open]");
	expect(open).toContain("display: grid");
	expect(open).toContain("padding: calc(24px * var(--scale, 1))");
	expect(open).toContain("gap: calc(12px * var(--scale, 1))");
});

test("rows use a 120px label column, 13px values and 30px actions", () => {
	const row = rule(".session-details-row");
	expect(row).toContain("grid-template-columns: 120px minmax(0, 1fr) auto");
	const value = rule(".session-details-value");
	expect(value).toContain("font: calc(var(--p-type-sm-size) * var(--scale, 1))/1.5 var(--mono)");
	const action = rule(".session-details-copy, .session-details-close");
	expect(action).toContain("min-block-size: calc(30px * var(--scale, 1))");
	expect(rule(".session-details-time .session-details-value"))
		.toContain("font-size: calc(var(--p-type-xs-size) * var(--scale, 1))");
});

test("the metrics block is bordered with mono tabular values", () => {
	const stats = rule(".session-details-stats");
	expect(stats).toContain("border: 1px solid var(--line)");
	expect(stats).toContain("display: grid");
	const label = rule(".session-details-metric-label");
	expect(label).toContain("text-transform: uppercase");
	expect(label).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale, 1))");
	const value = rule(".session-details-metric-value");
	expect(value).toContain("font-variant-numeric: tabular-nums");
	expect(value).toContain("var(--mono)");
});

test("paths wrap at separators without widening the dialog", () => {
	const value = rule(".session-details-value");
	expect(value).toContain("min-width: 0");
	expect(value).toContain("overflow-wrap: normal");
	expect(value).toContain("word-break: normal");
	expect(value).not.toContain("anywhere");
});

test("the native modal keeps scroll containment and needs no key handler", () => {
	expect(rule("dialog.session-details-dialog:modal")).toContain("overscroll-behavior: contain");
	const backdrop = rule("dialog.session-details-dialog::backdrop");
	expect(backdrop).toContain("overflow: hidden");
	expect(backdrop).toContain("overscroll-behavior: contain");
});
