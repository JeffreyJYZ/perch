// Wave 111 — bar composition and refusal hierarchy, both proved from the sheets.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const BAR = css("./composer-bar.css");
const CHROME = css("./chrome-composer.css");
const LAYOUT = css("./chrome-layout.css");
const TOKENS = css("./chrome-tokens.css");
const REFUSAL = css("./chrome-refusal.css");
const TRANSCRIPT = css("./transcript.css");
const FIT = css("./composer-send-fit.css");
const MENU = css("./composer-menu.css");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((entry) => entry.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("model and overflow share one 28px baseline inside the left group", () => {
	const model = rule(BAR, ".app .composer-model");
	const overflow = rule(BAR, ".app .composer-overflow");
	expect(model).toContain("height: var(--p-row-sm)");
	expect(overflow).toContain("width: var(--p-row-sm)");
	expect(overflow).toContain("height: var(--p-row-sm)");
	expect(overflow).toContain("font-size: var(--p-type-lg-size)");
	expect(rule(BAR, ".app .composer-overflow:hover")).toContain("background: var(--p-bg-raised)");
	expect(rule(CHROME, ".app .composer-foot")).toContain("gap: var(--p-space-3)");
	expect(rule(LAYOUT, ".app .composer-send")).toContain("margin-inline-start: auto");
});

test("the bar follows its content and the input keeps its measured height", () => {
	expect(TOKENS).toContain("--p-composer-box-height: 80px");
	expect(TOKENS).toContain("--p-composer-height: 112px");
	expect(TOKENS).toContain("--p-composer-meta-height: 36px");
	expect(rule(CHROME, ".app .composer-input-wrap")).toContain("flex: 0 0 auto");
	expect(rule(CHROME, ".app .composer-input")).toContain("flex: 0 0 auto");
	const box = rule(CHROME, ".app .composer");
	expect(box).not.toContain("max-width: none");
	expect(box).toContain("margin: 0 auto");
	expect(rule(TRANSCRIPT, ".main .composer")).toContain(
		"max-width: calc(var(--tr-column) + 2 * var(--tr-gutter))",
	);
});

test("nothing in the row clips mid-word at the 1024 minimum", () => {
	expect(rule(LAYOUT, ".app .composer-model")).toContain("text-overflow: ellipsis");
	expect(rule(BAR, ".app .composer-model-label")).toContain("text-overflow: ellipsis");
	for (const sheet of [BAR, CHROME, LAYOUT]) {
		expect(sheet).not.toMatch(/word-break:\s*break-all|overflow-wrap:\s*anywhere/);
	}
	// Pixel proof at 1024 and 1440 belongs to the coordinator's frames: needs frame.
});

test("form, menu and Send are never height-clipped", () => {
	expect(rule(CHROME, ".app .composer")).toContain("height: auto");
	expect(rule(CHROME, ".app .composer")).toContain("overflow: visible");
	const foot = rule(FIT, ".app .composer-root .composer .composer-foot");
	expect(foot).toContain("height: auto");
	expect(foot).toContain("min-height: var(--p-composer-meta-height)");
	expect(foot).toContain("overflow: visible");
	const send = rule(FIT, ".app .composer-root .composer button.composer-send.primary");
	expect(send).toContain("height: var(--p-row-sm)");
	expect(send).toContain("max-inline-size: 100%");
	const menu = rule(MENU, ".app .composer-menu");
	expect(menu).toContain("position: absolute");
	expect(menu).toContain("max-height: none");
	expect(menu).toContain("overflow: visible");
});

test("a refusal reads as title, reason and one outlined action on one line", () => {
	expect(rule(REFUSAL, ".app .notice-title")).toContain("color: var(--p-fg-1)");
	const reason = rule(REFUSAL, ".app .notice-reason");
	expect(reason).toContain("color: var(--p-fg-3)");
	expect(reason).toContain("font-size: var(--p-type-micro-size)");
	const action = rule(REFUSAL, ".app .notice-action");
	expect(action).toContain("background: var(--p-none)");
	expect(action).toContain("border: var(--p-hairline) solid var(--p-accent)");
	expect(action).toContain("color: var(--p-fg-1)"); // AA on the raised notice; accent stays on the border
	const box = rule(REFUSAL, ".app .notice-refusal");
	expect(box).toContain("grid-template-columns: auto minmax(0, 1fr) auto");
	expect(box).toContain("column-gap: var(--p-space-4)");
	expect(box).toContain("row-gap: var(--p-space-2)");
	expect(REFUSAL).toMatch(/@media \(max-width: 1023px\)/);
	// Both themes and the wide one-line render are frame checks: needs frame.
});
