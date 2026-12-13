// Wave 71 density: the rail, the session header and the transcript column, measured from
// docs/design/preview/real-conversation.png against the ai-client-oss rhythm.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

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

// Resolve the size a declaration sets, in px: a literal `Npx` or a
// `var(--p-type-*-size)` token looked up in tokens.css and its offscale import.
const size = (body, prop) => {
	const hit = body.match(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`));
	expect(hit).not.toBeNull();
	const value = hit[1].trim();
	const token = value.match(/var\(--p-type-([a-z-]+)-size\)/);
	if (token) {
		return tokenPx(`p-type-${token[1]}-size`);
	}
	const px = value.match(/([\d.]+)px/);
	expect(px).not.toBeNull();
	return Number(px[1]);
};

test("the default rail is 220px and the two narrow breakpoints survive", () => {
	const layout = css("../style-layout.css");
	expect(rule(layout, ".app")).toContain("grid-template-columns: 220px minmax(0, 1fr)");
	expect(layout).toContain("@media (max-width: 980px)");
	expect(layout).toContain("@media (max-width: 780px)");
});

test("session titles are 12px mono on 34px rows, project rows 34px, counts 10px", () => {
	const sidebar = css("./sidebar.css");
	const title = rule(sidebar, ".session-title");
	expect(title).toContain("font-size: calc(var(--p-type-xs-size) * var(--scale))");
	expect(title).not.toContain("font-family"); // inherits --ui, which resolves to --mono
	const row = rule(sidebar, ".session-list li.session-row");
	expect(row).toContain("min-height: calc(34px * var(--scale))");
	expect(row).toContain("height: calc(34px * var(--scale))");
	expect(rule(sidebar, ".unread-count")).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale))");
	const groups = css("./sidebar-groups.css");
	expect(rule(groups, ".worktree-summary")).toContain("min-height: calc(34px * var(--scale))");
	expect(rule(groups, ".worktree-count")).toContain("font-size: calc(var(--p-type-xxs-size) * var(--scale))");
	expect(rule(css("./sidebar-view.css"), ".session-view-segment")).toContain(
		"font-size: calc(var(--p-type-micro-size) * var(--scale))",
	);
	expect(rule(css("../style.css"), "body")).toContain("var(--ui)");
	expect(css("../style.css")).toMatch(/--ui:\s*var\(--mono\)/);
});

test("the session header is a 15px title, an 11px muted path and 28px actions", () => {
	const layout = css("../style-layout.css");
	expect(rule(layout, ".main-head h1")).toContain("font-size: calc(var(--p-type-ml-size) * var(--scale))");
	const path = rule(layout, ".main-head p");
	expect(path).toContain("font: calc(var(--p-type-micro-size) * var(--scale))/1.5 var(--mono)");
	expect(path).toContain("color: var(--text-muted)");
	expect(path).toContain("white-space: nowrap");
	const action = rule(css("./sidebar-menu.css"), ".session-menu-row button");
	expect(action).toContain("min-height: calc(28px * var(--scale))");
	expect(action).toContain("font-size: calc(var(--p-type-micro-size) * var(--scale))");
	expect(action).toContain("display: inline-flex");
});

test("the four header rows stay under 120px including the SESSION label", () => {
	const layout = css("../style-layout.css");
	const base = css("../style.css");
	const menu = css("./sidebar-menu.css");
	const head = rule(layout, ".main-head");
	const pad = head.match(/padding:\s*([\d.]+)px 24px ([\d.]+)px/);
	expect(pad).not.toBeNull();
	const label = rule(base, ".eyebrow");
	const labelLine = Number(label.match(/line-height:\s*([\d.]+)/)[1]);
	const h1 = rule(layout, ".main-head h1");
	const margin = h1.match(/margin:\s*([\d.]+)px 0 ([\d.]+)px/);
	expect(margin).not.toBeNull();
	const path = rule(layout, ".main-head p");
	const pathLine = Number(path.match(/\/\s*([\d.]+)\s+var\(--mono\)/)[1]);
	expect(pathLine).toBe(1.5);
	const menuRule = rule(menu, ".session-menu");
	const menuPad = menuRule.match(/margin-top:\s*([\d.]+)px;\s*padding-top:\s*([\d.]+)px/);
	expect(menuPad).not.toBeNull();
	expect(rule(base, "body")).toContain("/1.5 var(--ui)");
	const total =
		Number(pad[1]) +
		Number(pad[2]) +
		size(label, "font-size") * labelLine +
		Number(margin[1]) +
		size(h1, "font-size") * 1.5 +
		Number(margin[2]) +
		size(path, "font") * pathLine +
		Number(menuPad[1]) +
		Number(menuPad[2]) +
		size(rule(menu, ".session-menu-row button"), "min-height");
	expect(total).toBe(110);
	expect(total).toBeLessThanOrEqual(120);
});

// Live token values: the test names the token, never repeats its number.
const tokenPx = (name) => {
	const pattern = new RegExp(`--${name}:\\s*([\\d.]+)px`);
	const hit = pattern.exec(css("./tokens.css")) ?? pattern.exec(css("./tokens-offscale.css"));
	expect(hit, `${name} defined`).not.toBeNull();
	return Number(hit[1]);
};

test("the transcript measure and gutter come from tokens", () => {
	const tr = css("./transcript.css");
	const tokens = css("./tokens.css");
	const gutter = tokenPx("p-space-6");
	const measure = tokenPx("p-transcript-column");
	expect(gutter).toBeGreaterThan(0);
	expect(measure).toBeGreaterThan(gutter);
	expect(tokens).toContain("--p-space-6:");
	expect(tokens).toContain("--p-transcript-column:");
	const main = rule(tr, ".main");
	expect(main).toContain("--tr-gutter: var(--p-space-6)");
	expect(main).toContain("--tr-column: min(var(--transcript-width, 48rem), var(--p-transcript-column))");
	const column = rule(tr, ".transcript");
	expect(column).toContain("max-width: none");
	expect(column).toContain("padding: var(--tr-gutter)");
	expect(column).toContain("font-size: var(--p-type-sm-size)");
	expect(column).toContain("margin: 0");
	expect(rule(tr, ".main .composer")).toContain(
		"max-width: calc(var(--tr-column) + 2 * var(--tr-gutter))",
	);
});

test("cards: assistant fills, user caps, radius and labels use tokens", () => {
	const tr = css("./transcript.css");
	const radius = tokenPx("p-radius");
	const micro = tokenPx("p-type-micro-size");
	expect(radius).toBeGreaterThan(0);
	expect(micro).toBeGreaterThan(0);
	const card = rule(tr, ".tr-user, .tr-assistant, .tr-reasoning, .tr-note");
	expect(card).toContain("max-width: 100%");
	expect(card).toContain(`border-radius: var(--p-radius)`);
	expect(card).not.toContain("80%");
	// The cap is its own token; the assistant fills the same measure uncapped.
	expect(rule(tr, ".main")).toContain("--tr-user-cap:");
	expect(rule(tr, ".tr-user")).toContain("max-width: var(--tr-user-cap)");
	expect(rule(tr, ".tr-assistant")).toContain("margin-right: auto");
	expect(rule(tr, ".tr-label")).toContain("font-size: var(--p-type-micro-size)");
});
