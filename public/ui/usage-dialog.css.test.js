// Layout contract for the usage dialog. The rules themselves are the check:
// no app launch, no layout DOM, no network. Read the CSS as text.

import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./usage-dialog.css", import.meta.url), "utf8");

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

test("the dialog is a 560px box with 24px padding and 12px gaps", () => {
	const dialog = rule("dialog.usage-dialog");
	expect(dialog).toContain("width: min(560px, calc(100vw - 48px))");
	const open = rule("dialog.usage-dialog[open]");
	expect(open).toContain("display: grid");
	expect(open).toContain("padding: calc(24px * var(--scale, 1))");
	expect(open).toContain("gap: calc(12px * var(--scale, 1))");
});

test("labels are 10px uppercase heads over 13px mono values", () => {
	const label = rule(".usage-dialog-body .meter-label");
	expect(label).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale, 1))");
	expect(label).toContain("text-transform: uppercase");
	const value = rule(".usage-dialog-body .meter-value");
	expect(value).toContain("font: calc(var(--p-type-sm-size) * var(--scale, 1))/1.5 var(--mono)");
	expect(value).toContain("font-variant-numeric: tabular-nums");
	const group = rule(".usage-dialog-body .meter-group");
	expect(group).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale, 1))");
	expect(group).toContain("border-block-end: 1px solid var(--line)");
});

test("the close action and the heading are the settings shell's", () => {
	const close = rule(".usage-dialog-close");
	expect(close).toContain("min-block-size: calc(30px * var(--scale, 1))");
	expect(close).toContain("border: 1px solid var(--line)");
	const title = rule(".usage-dialog-head .eyebrow");
	expect(title).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale, 1))");
	expect(title).toContain("letter-spacing: 0.1em");
});

test("the total sits above a hairline, separated from the fields it sums", () => {
	const total = rule(".usage-dialog-total");
	expect(total).toContain("border-block-start: 1px solid var(--line)");
	expect(total).toContain("margin-block-start: calc(4px * var(--scale, 1))");
});

test("the native modal keeps scroll containment and needs no key handler", () => {
	expect(rule("dialog.usage-dialog:modal")).toContain("overscroll-behavior: contain");
	const backdrop = rule("dialog.usage-dialog::backdrop");
	expect(backdrop).toContain("overflow: hidden");
	expect(backdrop).toContain("overscroll-behavior: contain");
});
