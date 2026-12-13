// Wave 65 layout frame defects: About path rows and the Appearance zoom row.
// The rules themselves are the contract; no app launch and no layout DOM needed.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const src = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

function blocks(text) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*;/g, "");
	return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
}

function rule(text, selector) {
	const hit = blocks(text).find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

test("about rows are a two-column grid with a shrinkable value track", () => {
	const row = rule(css("./about-pane.css"), ".about-row");
	expect(row).toContain("display: grid");
	expect(row).toContain("grid-template-columns: minmax(96px, auto) minmax(0, 1fr)");
	expect(row).toContain("align-items: center");
	expect(row).toContain("gap: 12px");
	expect(row).not.toContain("position: absolute");
});

test("path values wrap in the wide track and Copy shares the value's row", () => {
	const text = css("./about-pane.css");
	const path = rule(text, ".about-value");
	expect(path).toContain("grid-column: 2");
	expect(path).toContain("min-width: 0");
	// Non-copy values keep the one-line clip; copy-row paths wrap so the tail stays readable.
	expect(path).toContain("white-space: nowrap");
	expect(path).toContain("text-overflow: ellipsis");
	const copyPath = rule(text, ".about-copy .about-value");
	expect(copyPath).toContain("white-space: normal");
	expect(copyPath).toContain("overflow-wrap: anywhere");
	// Copy gets its own narrow track so it cannot steal the path's width.
	expect(rule(text, ".about-copy")).toContain("grid-template-columns: minmax(96px, auto) minmax(0, 1fr) auto");
	const button = rule(text, ".about-copy-button");
	expect(button).toContain("grid-column: 3");
	expect(button).toContain("justify-self: end");
	const tip = rule(text, ".copy-tip");
	expect(tip).toContain("display: none");
	expect(text).toContain(".about-copy-button[data-copied] + .copy-tip,");
	expect(text).toContain(".copy-tip { display: block; opacity: 1; }");
});

test("appearance rows wrap with a gap, and neither row uses absolute positioning", () => {
	const text = css("./settings-rows.css");
	const row = rule(text, ".appearance-rail-row");
	expect(row).toContain("display: flex");
	expect(row).toContain("align-items: center");
	expect(row).toContain("flex-wrap: wrap");
	expect(row).toContain("gap: 8px");
	const label = rule(text, ".appearance-rail-row > .field-label");
	expect(label).toContain("flex: 1 1 auto");
	expect(label).toContain("margin: 0");
	for (const file of ["./about-pane.css", "./settings-rows.css"]) {
		for (const block of blocks(css(file))) {
			if ([".about-row", ".appearance-rail-row"].includes(block.selector)) {
				expect(block.body).not.toContain("position: absolute");
			}
		}
	}
});

test("zoom row uses the styled class and buttons keep the bordered 12px look", () => {
	expect(src("./page-zoom.js")).toContain('row.className = "appearance-rail-row"');
	expect(src("./page-zoom.js")).toContain('button.className = "appearance-zoom-reset"');
	expect(src("./page-zoom.js")).not.toContain('button.className = "appearance-rail-move"');
	expect(src("./settings-appearance.js")).toContain('wrap.className = "appearance-rail-row"');
	expect(src("./settings-appearance.js")).toContain('btn.className = "appearance-rail-move"');
	const button = rule(css("../style.css"), "button");
	expect(button).toContain("border: 1px solid var(--line)");
	expect(button).toContain("font-size: calc(var(--p-type-xs-size) * var(--scale))");
	expect(css("./settings-rows.css")).not.toContain(".appearance-rail-move");
	const page = src("../index.html");
	expect(page).toContain('href="/ui/settings-rows.css"');
	expect(page).toContain('href="/ui/about-pane.css"');
});
