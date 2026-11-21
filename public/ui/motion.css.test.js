// The opt-out lives in one scoped block in style.css, plus one rule beside each animation.
// Nothing outside [data-motion="reduce"] may lose its motion.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const STYLE = read("../style.css");

const MARK = "/* Reduce motion";
function block() {
	const start = STYLE.indexOf(MARK);
	expect(start).toBeGreaterThanOrEqual(0);
	return STYLE.slice(start);
}

function selectors(css) {
	return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)]
		.flatMap((m) => m[1].split(","))
		.map((s) => s.trim())
		.filter(Boolean);
}

test("one reduction block exists and every selector is scoped to the attribute", () => {
	const css = block();
	const all = selectors(css);
	expect(all.length).toBeGreaterThan(0);
	for (const selector of all) {
		expect(selector.startsWith('[data-motion="reduce"]')).toBe(true);
	}
});

test("the block switches off transitions, the running pulse and the streaming caret", () => {
	const css = block();
	expect(css).toContain("transition: none");
	expect(css).toContain("animation: none");
	const joined = selectors(css).join(" ");
	expect(joined).toContain(".tab-running");
	expect(joined).toContain('[data-running="true"]');
	expect(joined).toContain("[data-streaming]");
	expect(joined).toContain(".tr-stream-caret");
});

const ANIMATED = {
	"transcript-nav.css": ".tr-item.is-flash",
	"about-pane.css": ".copy-tip",
	"browser-pane.css": ":is(.browser-url, .browser-go, .browser-close)",
	"file-actions.css": ".file-actions-menu",
	"review-pane.css": ".rp-close",
	"activity-chips.css": ".activity-chip",
};

for (const [file, target] of Object.entries(ANIMATED)) {
	test(`${file} has one attribute-scoped rule beside its animation`, () => {
		const css = read(file);
		expect(css.split('[data-motion="reduce"]').length - 1).toBe(1);
		expect(css).toContain(`[data-motion="reduce"] ${target}`);
	});
}

test("the reduction block leaves the landed flash rule alone", () => {
	const css = block();
	expect(css).not.toContain("tr-landed");
	expect(css).not.toContain(".tr-item.is-flash");
});
