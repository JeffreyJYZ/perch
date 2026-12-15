// Both empty states are quiet hints: 13px muted, never red. A real refusal
// keeps its own danger colour. Page-only, no app.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all } from "./test-dom.js";
import { harness } from "./review-pane.harness.js";

const CSS = readFileSync(new URL("./review-pane.css", import.meta.url), "utf8");
const DOCK = readFileSync(new URL("./review-dock.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("both empty-state copies are 13px muted, not red diagnostics", () => {
	const hint = rule(".rp-nosession, .rp-empty");
	expect(hint).toContain("calc(var(--p-type-sm-size) * var(--scale))");
	expect(hint).toContain("color: var(--text-muted)");
	expect(hint).not.toContain("var(--danger)");
	expect(hint).not.toContain("font: calc(11px"); // distinct from the loading/refusal rows
	expect(rule(".rp-loading,\n.rp-refusal")).not.toContain("rp-empty");
});

test("a real refusal still carries the danger colour", () => {
	expect(CSS).toContain(".rp-refusal { color: var(--danger); }");
});

test("added and removed rows consume the two diff tokens the transcript declares", () => {
	expect(rule(".rp-file-body .tr-diff-add")).toContain("background: var(--diff-add)");
	expect(rule(".rp-file-body .tr-diff-del")).toContain("background: var(--diff-del)");
	expect(rule(".review-pane")).toContain("--diff-add:");
	expect(rule(".review-pane")).toContain("--diff-del:");
});

test("those tint rules name the classes tint() actually puts on the spans", async () => {
	const h = harness({ ok: true, files: [{ path: "meter.ts", diff: "-  return total + 1;\n+  return total + 2;" }] });
	try {
		await h.pane.open();
		const row = h.rows()[0];
		expect(all(row, "tr-diff-del")).toHaveLength(1);
		expect(all(row, "tr-diff-add")).toHaveLength(1);
		expect(all(row, "tr-diff-line--del")).toHaveLength(0);
		expect(all(row, "tr-diff-line--add")).toHaveLength(0);
		expect(CSS).toContain(".rp-file-body .tr-diff-add {");
		expect(CSS).toContain(".rp-file-body .tr-diff-del {");
	} finally {
		h.restore();
	}
});

test("a code line never wraps: the diff body scrolls sideways, the list keeps vertical scroll", () => {
	const body = rule(".rp-file-body .tr-diff");
	expect(body).toContain("white-space: pre;");
	expect(body).toContain("overflow-wrap: normal;");
	expect(body).toContain("overflow-x: auto;");
	expect(body).not.toContain("white-space: pre-wrap");
	// The dock owns vertical scroll; sideways scroll belongs to the <pre> alone.
	expect(DOCK).toMatch(/\.rp-list\s*\{[^}]*overflow-y:\s*auto/s);
});

test("the diff fades only its right edge, and only while more characters remain", () => {
	const fade = rule(".rp-file-body .tr-diff.rp-diff-scrolls");
	expect(fade).toContain("mask-image: linear-gradient(");
	expect(fade).toContain("to right");
	expect(fade).toContain("var(--p-fg-1) calc(100% - var(--p-space-6))");
	expect(fade).toContain("color-mix(in srgb, var(--p-fg-1) 40%, var(--p-none))");
	expect(fade).toContain("var(--p-none)");
	// A diff that fits has no signal at all: the mask lives on the toggled class.
	expect(rule(".rp-file-body .tr-diff")).not.toContain("mask-image");
});
