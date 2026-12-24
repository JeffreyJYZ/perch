// Wave 67 layout lane: the settings surface as a full-window page, proved by the
// CSS rules themselves. No layout DOM, no app launch and no network.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
// Row rules live in per-family sheets imported by settings-rows.css; read the
// entry as the browser applies it by inlining each @import in place.
const rows = css("./settings-rows.css").replace(
	/@import\s+url\("([^"]+)"\)\s*;/g,
	(_, href) => css(href),
);
const pane = css("./settings-pane.css");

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

test("the settings root is a full-window scroller, not a 340px drawer", () => {
	const root = rule(pane, ".settings-root");
	expect(root).toContain("position: absolute");
	expect(root).toContain("inset: 0");
	expect(root).toContain("overflow-y: auto");
	expect(root).toContain("overscroll-behavior: contain");
	expect(root).not.toContain("width:");
	expect(root).not.toContain("border-left");
	expect(pane).not.toContain("340px");
});

test("the header sticks over the scroll and the content column is centred", () => {
	const head = rule(pane, ".settings-head");
	expect(head).toContain("position: sticky");
	expect(head).toContain("top: 0");
	expect(head).toContain("background: var(--bg-base)");
	expect(head).toContain("border-bottom: 1px solid var(--line)");
	// A focused field must clear the sticky bar when the root scrolls it into view.
	expect(rule(pane, ".settings-root")).toContain("scroll-padding-top: var(--p-head-height)");
	const column = rule(pane, ".settings");
	expect(column).toContain("max-width: 720px");
	expect(column).toContain("margin: 0 auto");
	expect(column).toContain("padding: 24px 32px 64px");
});

test("sections are 28px apart under a hairline, with 10px uppercase heads", () => {
	const section = rule(pane, ".settings > .field, .settings > .provider-pane");
	expect(section).toContain("margin: 28px 0 0");
	expect(section).toContain("padding-top: 16px");
	expect(section).toContain("border-top: 1px solid var(--line)");
	const label = rule(pane, ".settings .field-label, .settings .label");
	expect(label).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale))");
	expect(label).toContain("letter-spacing: 0.1em");
	expect(label).toContain("text-transform: uppercase");
	expect(label).toContain("color: var(--text-faint)");
});

test("fields, hints and buttons carry unscaled control floors", () => {
	expect(rule(pane, ".field-input")).toContain("min-height: 34px");
	expect(rule(pane, ".field-input")).toContain("padding: var(--p-optical-pad-6) 8px");
	expect(rule(pane, ".field-input")).toContain("font-size: calc(var(--p-type-sm-size) * var(--scale))");
	expect(rule(pane, "select.field-input")).toContain("min-height: 34px");
	// The shared select padding outranks .field-input; this exception restores it.
	expect(rule(pane, ".settings select.field-input")).toContain("padding: var(--p-optical-pad-6) 8px");
	const shared = rule(pane, ".settings button, .settings select");
	expect(shared).toContain("min-height: 30px");
	expect(shared).toContain("padding: 5px 12px");
	expect(shared).toContain("font-size: calc(var(--p-type-sm-size) * var(--scale))");
	for (const selector of [
		".settings-head button",
		".field-pick",
		".field-check, .field-clear-key",
		".mcp-actions > button, .mcp-add > button",
	]) {
		const text = pane.includes(selector) ? pane : rows;
		expect(rule(text, selector)).toContain("min-height: 30px");
		expect(rule(text, selector)).toContain("padding: 5px 12px");
	}
	// The preset chip carries the same recipe from its single owner, provider-pane.css.
	const own = css("./provider-pane.css");
	expect(rule(own, ".preset-chip")).toContain("min-height: 30px");
	expect(rule(own, ".preset-chip")).toContain("padding: 5px 12px");
	for (const [selector, height] of [
		[".check-line", "16px"],
		[".model-enabled-row", "34px"],
		[".mcp-row", "36px"],
	]) {
		expect(rule(rows, selector)).toContain(`min-height: ${height}`);
	}
	expect(rule(pane, ".field-hint")).toContain("font-size: calc(var(--p-type-xs-size) * var(--scale))");
	expect(rule(rows, ".check-line")).toContain("font-size: calc(var(--p-type-xs-size) * var(--scale))");
});

test("no control min-height or padding in the settings sheets scales with type", () => {
	let floors = 0;
	for (const text of [pane, rows]) {
		for (const block of blocks(text)) {
			for (const declaration of block.body.split(";")) {
				if (!/(?:^|-)(?:min-height|padding)\s*:/.test(declaration.trim())) continue;
				floors += 1;
				expect(declaration).not.toContain("var(--scale)");
				expect(declaration).toMatch(/\d+px/);
			}
		}
	}
	expect(floors).toBeGreaterThan(10);
	// Type is the one thing still scaled; the guard above must not cover it.
	expect(pane).toContain("font-size: calc(var(--p-type-sm-size) * var(--scale))");
	expect(rows).toContain("font: calc(var(--p-type-sm-size) * var(--scale))/1.5 var(--mono)");
});

test("bordered rows keep their structure at 12px padding and 12px gaps", () => {
	for (const selector of [".model-enabled-row", ".worktree-row", ".mcp-row"]) {
		const body = rule(rows, selector);
		expect(body).toContain("padding: 12px");
		expect(body).toContain("gap: 12px");
	}
	for (const selector of [".model-enabled-list", ".worktree-list", ".mcp-list"]) {
		expect(rule(rows, selector)).toContain("gap: 12px");
	}
	// The appearance row is shared with page-zoom; its 8px gap stays intact.
	expect(rule(rows, ".appearance-rail-row")).toContain("flex-wrap: wrap");
	expect(rule(rows, ".appearance-rail-row")).toContain("gap: 8px");
});

test("no rule in either settings stylesheet sets type below 10px", () => {
	const tokenValue = new Map(
		[...css("./tokens.css").matchAll(/(--p-type-[a-z]+-size)\s*:\s*([\d.]+)px/g)].map((m) => [m[1], Number(m[2])]),
	);
	for (const m of css("./tokens-offscale.css").matchAll(/(--p-type-[a-z]+-size)\s*:\s*([\d.]+)px/g)) {
		tokenValue.set(m[1], Number(m[2]));
	}
	let count = 0;
	for (const text of [pane, rows]) {
		for (const m of text.matchAll(/font(?:-size)?:\s*calc\((?:(\d+(?:\.\d+)?)px|var\((--p-type-[a-z]+-size)\)) \* var\(--scale\)\)/g)) {
			count += 1;
			const size = m[1] ? Number(m[1]) : tokenValue.get(m[2]);
			expect(size, m[0]).toBeGreaterThanOrEqual(10);
		}
		expect(text).not.toMatch(/font-size:\s*\d+px/);
	}
	expect(count).toBeGreaterThan(0);
});

test("rows cannot outgrow the centre column at 900px or 560px", () => {
	const contentWidth = (windowWidth) => Math.min(720, windowWidth) - 2 * 32;
	expect(contentWidth(900)).toBe(656);
	expect(contentWidth(560)).toBe(496);
	for (const width of [900, 560]) {
		expect(contentWidth(width)).toBeGreaterThanOrEqual(320);
	}
	// Long content shrinks; controls keep their minimum size and rows wrap.
	for (const selector of [".worktree-row", ".field-presets", ".appearance-rail-row"]) {
		expect(rule(rows, selector)).toContain("flex-wrap: wrap");
	}
	expect(rule(rows, ".mcp-add")).toContain("grid-template-columns: minmax(0, 1fr)");
	// The row wraps the whole action group; the group itself never splits into
	// a lone button below the others, and the name shrinks rather than pushing
	// the row past the 496px budget.
	expect(rule(rows, ".mcp-row")).toContain("flex-wrap: wrap");
	expect(rule(rows, ".mcp-actions")).toContain("flex-wrap: nowrap");
	expect(rule(rows, ".mcp-actions")).toContain("margin-inline-start: auto");
	for (const selector of [".worktree-name", ".mcp-name"]) {
		expect(rule(rows, selector)).toContain("min-width: 0");
	}
	expect(rule(pane, ".field-input")).toContain("min-width: 0");
	// No fixed pixel width in either sheet can pin a row past the 496px budget.
	for (const text of [pane, rows]) {
		expect(text).not.toMatch(/(?:^|[;{])\s*(?:min-)?width:\s*\d+px/);
	}
});
