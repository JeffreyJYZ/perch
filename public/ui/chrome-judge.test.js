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

test("all rail chips fit the pane content width", () => {
	const chips = rule(RAIL, ".app .session-view-segment, .app .session-archive-chip, .app .session-pin-chip");
	expect(chips).toContain("padding: 0");
	expect(chips).toContain("letter-spacing: var(--p-tracking-chip-tight)");
	expect(rule(RAIL, ".app .session-view")).toContain("gap: 0");
	expect(TOKENS).toContain("--p-rail-width: 264px;");
	// Browser-measured 11px mono text widths; tight tracking removes 0.44px per glyph.
	const words = ["All", "Recent", "Unread", "Pinned", "Archived", "Projects"];
	const widths = [20.4, 40.8, 40.8, 40.8, 54.4, 54.4];
	const total = words.reduce((sum, word, i) => sum + widths[i] - word.length * 0.44, 0);
	expect(total).toBeLessThanOrEqual(264 - 24);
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
