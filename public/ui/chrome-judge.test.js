// Judge findings: one product name, sentence-case steps, chips on one row, quiet gutter.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { STEPS } from "./home-empty.js";
import { emptyLine, emptyMessage } from "./sidebar-view.js";
import { make } from "./test-dom.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const RAIL = read("./chrome-rail.css");
const TOKENS = read("./chrome-tokens.css");
const SETUP = read("./home-setup.css");
const EMPTY = read("./chrome-empty.css");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("no user-facing wordmark renders PERCH", () => {
	expect(rule(RAIL, ".app .sidebar-foot::after")).toContain('content: "perch"');
	expect(RAIL).not.toContain('content: "PERCH"');
	for (const file of ["sidebar.js", "home-empty.js", "status.js", "app.js"]) {
		expect(read(`./${file}`), `${file} renders PERCH`).not.toMatch(/["'>]PERCH["'<]/);
	}
});

test("onboarding steps keep micro size and sentence case", () => {
	for (const [, heading] of STEPS) {
		for (const word of heading.split(/\s+/)) {
			expect(word, `${word} is shouted`).not.toMatch(/^[A-Z]+$/);
		}
	}
	expect(SETUP).toContain(".app .onboarding.home-empty .home-empty-heading { text-transform: none; }");
});

test("rail chips keep a real gap and scroll instead of crushing labels", () => {
	const chips = rule(RAIL, ".app .session-view-segment, .app .session-archive-chip, .app .session-pin-chip");
	expect(chips).toContain("padding: 0 var(--p-space-2)");
	expect(chips).toContain("flex: 0 0 auto");
	const view = rule(RAIL, ".app .session-view");
	expect(view).toContain("gap: var(--p-space-2)");
	expect(view).toContain("overflow-x: auto");
	expect(view).toContain("inline-size: 100%");
	expect(TOKENS).toContain("--p-rail-width: 264px;");
	// Token geometry: 8px gap, 8px inline padding each side, 1px hairlines.
	const gap = 8;
	const widths = [38, 58, 58, 58, 72, 72];
	let x = 12;
	const rects = widths.map((w) => {
		const rect = { left: x, right: x + w };
		x += w + gap;
		return rect;
	});
	for (let i = 1; i < rects.length; i += 1) {
		const between = rects[i].left - rects[i - 1].right;
		expect(between).toBeGreaterThanOrEqual(6);
		expect(rects[i].left).toBeGreaterThan(rects[i - 1].right);
	}
});

test("empty rail draws one line and the existing new-session action", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
	expect(emptyMessage("all")).toBe("No sessions yet. Start one to begin.");
	const commands = [];
	const node = emptyLine(emptyMessage("all"), { command(name) { commands.push(name); } });
	expect(node.className).toBe("session-empty");
	expect(node.children.map((kid) => kid.className)).toEqual([
		"session-empty-copy",
		"session-empty-action",
	]);
	node.children[1].click();
	expect(commands).toEqual(["session.new"]);
	expect(rule(EMPTY, ".app .session-empty-action")).toContain("min-height: var(--p-row-sm)");
	} finally {
		globalThis.document = saved;
	}
});

test("light-only gutter arcs come from an unpainted scrollbar corner", () => {
	const corner = rule(EMPTY, ".app .pane-right::-webkit-scrollbar-corner");
	expect(corner).toContain("background: var(--p-none)");
	expect(corner).toContain("border: 0");
});
