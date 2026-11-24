// Wave 93k — first screen skin. The welcome is not a void, recent rows carry
// real metadata, and notes has a visible idle/edit contract. No app launch.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { welcome } from "./home-empty.js";
import { noMatch } from "./sidebar-search.js";
import { panel, sessionRow } from "./home-rows.js";
import { mountNotes } from "./notes.js";
import { mount as mountGoal } from "./goal-line.js";
import { build as buildSnippets } from "./snippets-dom.js";
import { all, find, make, textOf } from "./test-dom.js";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const HOME = css("home-wave93.css");
const NOTES = css("notes-wave93.css");
const BASE = css("../style.css");

function documentStub() {
	const previous = globalThis.document;
	const head = make("head");
	const doc = {
		createElement: make,
		activeElement: null,
		head,
		getElementById(id) {
			return head.children.find((n) => n.id === id) ?? null;
		},
	};
	globalThis.document = doc;
	return () => {
		globalThis.document = previous;
	};
}

function sheet(source, selector) {
	const clean = source.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hits = blocks.filter((b) => b.selector === selector);
	expect(hits.length, `missing rule ${selector}`).toBeGreaterThan(0);
	return hits.map((b) => b.body).join(" ");
}

test("each host sheet imports its new skin once at the top and keeps old rules", () => {
	for (const [host, skin] of [
		["home.css", "home-wave93.css"],
		["notes.css", "notes-wave93.css"],
	]) {
		const source = css(host);
		const imports = source.match(new RegExp(`@import url\\("\\./${skin}"\\);`, "g")) ?? [];
		expect(imports, host).toHaveLength(1);
		expect(source.indexOf(imports[0]), host).toBe(0);
	}
	expect(css("home.css")).toContain("max-width: 760px");
	expect(css("notes.css")).toContain("min-height: calc(220px * var(--scale))");
});

test("both skins are token-only and leave the shared focus and scrim contracts", () => {
	for (const source of [HOME, NOTES]) {
		expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(source).not.toMatch(/\d+px\b/);
		expect(source).not.toMatch(/box-shadow|text-shadow/);
		expect(source).not.toMatch(/outline:\s*(?:none|0)\b/);
		expect(source).not.toMatch(/backdrop[^{]*\{[^}]*background:/);
	}
});

test("welcome renders a headline and one accented primary action", () => {
	const restore = documentStub();
	try {
		const view = welcome({ baseUrl: "https://api.test", model: "ds" });
		expect(textOf(find(view.section, "onboarding-title"))).toBe("Welcome to perch.");
		expect(textOf(find(view.section, "home-empty-primary"))).toBe("New session");
		expect(all(view.section, "home-empty-primary")).toHaveLength(1);
		expect(textOf(find(view.section, "home-empty-context"))).toContain("api.test");
		expect(sheet(HOME, ".onboarding.home-empty .home-empty-primary")).toContain(
			"background: var(--p-accent)",
		);
	} finally {
		restore();
	}
});

test("recent rows carry title, project and a relative time in the mono ramp", () => {
	const restore = documentStub();
	try {
		const view = panel({}, () => {});
		const now = Date.now();
		for (const [id, title, worktree, ago] of [
			["s1", "Meter drift", "/work/perch", 0],
			["s2", "Focus ring", "/work/tools", 3_600_000],
			["s3", "Row density", "/work/jyz.land", 172_800_000],
		]) {
			view.list.append(sessionRow({}, {
				id, title, worktree, updatedAt: now - ago,
			}));
		}
		const rows = all(view.list, "home-session");
		expect(rows).toHaveLength(3);
		expect(all(view.list, "home-title").map(textOf)).toContain("Meter drift");
		expect(all(view.list, "home-where").map(textOf)).toContain("perch");
		expect(all(view.list, "home-when").map(textOf)).toEqual([
			"just now", "1h ago", "2d ago",
		]);
		const meta = sheet(
			HOME,
			".app .home .home-where, .app .home .home-when",
		);
		expect(meta).toContain("var(--p-font-mono)");
		expect(meta).toContain("tabular-nums");
	} finally {
		restore();
	}
});

test("empty recent has copy and an action instead of a void", () => {
	const restore = documentStub();
	try {
		const line = noMatch("zzz");
		line.classList.add("home-empty");
		expect(textOf(line)).toBe('No session matches "zzz".');
		const view = welcome({});
		expect(textOf(find(view.section, "home-empty-primary"))).toBe("New session");
		expect(sheet(HOME, ".app .home .home-empty")).toContain("color: var(--p-fg-3)");
	} finally {
		restore();
	}
});

test("notes idle and edit classes swap field chrome, and focus keeps a ring", () => {
	const previousStorage = globalThis.localStorage;
	const restore = documentStub();
	const root = make("div");
	globalThis.localStorage = {
		getItem: () => null,
		setItem() {},
	};
	try {
		const notes = mountNotes(root, {}, () => "/work/perch");
		expect(notes.dialog.classList.contains("notes-idle")).toBe(true);
		expect(notes.dialog.classList.contains("notes-edit")).toBe(false);
		notes.textarea.fire("focus");
		expect(notes.dialog.classList.contains("notes-edit")).toBe(true);
		expect(sheet(NOTES, ".notes-dialog.notes-idle .notes-input")).toContain(
			"border: var(--p-hairline) solid var(--p-none)",
		);
		expect(sheet(NOTES, ".notes-dialog.notes-edit .notes-input, .notes-dialog:focus-within .notes-input")).toContain(
			"border: var(--p-hairline) solid var(--p-line)",
		);
		notes.textarea.fire("blur");
		expect(notes.dialog.classList.contains("notes-idle")).toBe(true);
		notes.close();
		expect(notes.dialog.classList.contains("notes-edit")).toBe(false);
		const ring = BASE.match(/:focus-visible\s*\{([^}]*)\}/);
		expect(ring?.[1]).toContain("outline: 2px solid var(--p-accent");
		expect(sheet(NOTES, ".notes-dialog .notes-input:focus, .notes-dialog .notes-input:focus-visible")).toContain(
			"border-color: var(--p-accent)",
		);
	} finally {
		globalThis.localStorage = previousStorage;
		restore();
	}
});

test("goal line and snippets picker each inject one runtime link", () => {
	const restore = documentStub();
	try {
		const root = make("div");
		const textarea = make("textarea");
		root.append(textarea);
		textarea.parentNode = root;
		root.ownerDocument = globalThis.document;
		mountGoal(root, { state: {}, subscribe() {} }, textarea);
		mountGoal(root, { state: {}, subscribe() {} }, textarea);
		buildSnippets(globalThis.document, root);
		buildSnippets(globalThis.document, root);
		const links = globalThis.document.head.children.map((n) => n.href);
		expect(links).toContain("/ui/goal-line.css");
		expect(links).toContain("/ui/snippets-picker.css");
		expect(links.filter((h) => h === "/ui/goal-line.css")).toHaveLength(1);
		expect(links.filter((h) => h === "/ui/snippets-picker.css")).toHaveLength(1);
	} finally {
		restore();
	}
});
