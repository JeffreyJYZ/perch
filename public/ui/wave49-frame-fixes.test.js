// Wave 49 frame defects, proved by rule and by the composer's own height logic.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { COMPOSER_EMPTY_PX, COMPOSER_MAX_PX, grow, growHeight } from "./composer-height.js";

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

test("rail tabs are one content-width flex row with no wrap", () => {
	const text = css("./file-tree.css");
	const row = rule(text, ".rail-tabs");
	const tab = rule(text, ".rail-tabs .rail-tab");
	const active = rule(text, ".rail-tab.is-active");
	expect(row).toContain("display: flex");
	expect(row).toContain("align-items: baseline");
	expect(row).toContain("gap: 12px");
	expect(row).not.toContain("flex-wrap");
	expect(row).not.toContain("grid");
	expect(tab).not.toMatch(/(^|;)\s*flex\s*:/);
	expect(tab).toContain("text-align: left");
	expect(tab).toContain("padding: 0 0 3px");
	expect(tab).toContain("border: 0");
	expect(tab).toContain("min-width: 0");
	expect(tab).toContain("overflow: hidden");
	expect(tab).toContain("text-overflow: ellipsis");
	expect(tab).toContain("white-space: nowrap");
	expect(tab).toContain("font-size: calc(var(--p-type-xxxs-size) * var(--scale))");
	expect(tab).toContain("letter-spacing: 0.04em");
	expect(tab).toContain("text-transform: uppercase");
	expect(active).toContain("border-bottom-color: var(--line-strong)");
	expect(row).not.toMatch(/(^|;)\s*width\s*:/);
	expect(tab).not.toMatch(/(^|;)\s*width\s*:/);
	expect(text).not.toContain("@media");
	expect(blocks(text).filter((b) => [".rail-tabs", ".rail-tabs .rail-tab"].includes(b.selector))).toHaveLength(2);
	expect((src("../index.html").match(/class="rail-tab[\s"]/g) || []).length).toBe(3);
	const layout = css("../style-layout.css");
	expect(layout).toContain("@media (max-width: 780px)");
	expect(layout).toContain("176px");
});

test("rail labels plus two gaps fit the 176px content width", () => {
	const text = css("./file-tree.css");
	const tab = rule(text, ".rail-tabs .rail-tab");
	expect(tab).toContain("font-size: calc(var(--p-type-xxxs-size) * var(--scale))");
	expect(tab).toContain("letter-spacing: 0.04em");
	const gap = Number(rule(text, ".rail-tabs").match(/gap:\s*(\d+)px/)[1]);
	expect(gap).toBe(12);
	// Bun has no layout DOM; derive content width from the CSS box model instead.
	const sidebar = css("../ui/sidebar.css");
	expect(rule(sidebar, ".sidebar-head")).toContain("padding: 12px");
	expect(rule(sidebar, ".sidebar")).toContain("border-right: 1px solid var(--line)");
	const content = 176 - 2 * 12 - 1;
	const labels = ["Sessions", "Files", "Sources"];
	const page = src("../index.html");
	for (const label of labels) {
		expect(page).toContain(`>${label}</button>`);
	}
	const ADVANCE_EM = 0.6; // monospace glyph advance; tracking adds per character
	const perChar = 9 * (ADVANCE_EM + 0.04);
	const widths = labels.map((label) => perChar * label.length);
	expect(widths.map(Math.round)).toEqual([46, 29, 40]);
	const total = widths.reduce((sum, width) => sum + width, 0) + 2 * gap;
	expect(Math.round(total)).toBe(139);
	expect(total).toBeLessThan(content);
	const letters = labels.reduce((sum, label) => sum + label.length, 0);
	expect(10 * (ADVANCE_EM + 0.04) * letters + 2 * gap).toBeGreaterThan(content);
});

test("worktree name and one action cluster share the row until they cannot", () => {
	const sheet = css("./settings-rows-worktrees.css");
	const row = rule(sheet, ".worktree-row");
	const name = rule(sheet, ".worktree-name");
	const actions = rule(sheet, ".worktree-actions");
	const buttons = rule(sheet, ".worktree-actions > .field-pick");
	expect(row).toContain("flex-wrap: wrap");
	expect(name).toContain("flex: 1 1 auto");
	expect(name).toContain("min-width: 0");
	expect(actions).toContain("flex: 0 0 auto");
	expect(actions).toContain("flex-wrap: nowrap");
	expect(actions).toContain("margin-inline-start: auto");
	expect(buttons).toContain("flex-shrink: 0");
	// One band: the head draws it, so the group below it must not draw a second.
	const group = rule(sheet, "#settings .settings #section-worktrees > .worktree-list");
	expect(group).toContain("border-top: 0");
	expect(rule(sheet, ".worktree-list")).toContain("gap: 12px");
	expect(css("./settings-pane.css")).toContain("inset: 0");
});

test("settings labels are uppercase 10px at 0.1em in --text-faint", () => {
	const text = css("./settings-pane.css");
	const label = rule(text, ".settings .field-label, .settings .label");
	expect(label).toContain("text-transform: uppercase");
	expect(label).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale))");
	expect(label).toContain("letter-spacing: 0.1em");
	expect(label).toContain("color: var(--text-faint)");
	expect(text).not.toContain(".settings > .field > .field-label");
	const models = src("./settings-models.js");
	expect(models).toContain('modelIdLabel.textContent = "Model id"');
	expect(models).not.toContain('aria-label", "Model"');
});

test("composer.css floors the empty field at 44px and caps growth at 160px", () => {
	const field = rule(css("./composer.css"), ".composer-input");
	expect(field).toContain("height: calc(44px * var(--scale))");
	expect(field).toContain("min-height: calc(44px * var(--scale))");
	expect(field).toContain("max-height: calc(160px * var(--scale))");
	expect(COMPOSER_EMPTY_PX).toBe(44);
	expect(COMPOSER_MAX_PX).toBe(160);
});

test("composer height: empty 44px, three lines grow, twenty lines clamp at 160", () => {
	expect(growHeight(20, 1)).toBe(44);
	expect(growHeight(74, 1)).toBe(74);
	expect(growHeight(400, 1)).toBe(160);
});

test("auto-grow follows --scale and is wired into the composer update path", () => {
	expect(growHeight(20, 1.5)).toBe(66);
	expect(growHeight(400, 1.5)).toBe(240);
	expect(src("./composer.js")).toContain("grow(ta)");
	const previous = globalThis.document;
	globalThis.document = { documentElement: { style: { getPropertyValue: () => "1" } } };
	try {
		const ta = { style: {}, scrollHeight: 74 };
		grow(ta);
		expect(ta.style.height).toBe("74px");
		ta.scrollHeight = 20;
		grow(ta);
		expect(ta.style.height).toBe("44px");
		ta.scrollHeight = 400;
		grow(ta);
		expect(ta.style.height).toBe("160px");
	} finally {
		globalThis.document = previous;
	}
});
