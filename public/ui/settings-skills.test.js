import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textOf } from "./test-dom.js";
import { EMPTY_SKILLS, mountSkills } from "./settings-skills.js";

function harness(answer) {
	const savedDocument = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = {
		head: make("head"),
		documentElement,
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const notes = [];
	const calls = [];
	const state = {
		error: undefined,
		patch(patch) {
			Object.assign(this, patch);
		},
	};
	const ctx = {
		state,
		subscribe() {},
		command() {
			return Promise.resolve();
		},
		invoke(name, args, options = {}) {
			calls.push([name, args, options]);
			if (answer instanceof Error) {
				const sentence = `${name} refused: ${answer.message}`;
				if (options.quiet) {
					options.onFailure?.(sentence);
					return Promise.resolve(undefined);
				}
				notes.push(sentence);
				state.patch({ error: sentence });
				return Promise.resolve(undefined);
			}
			return Promise.resolve(answer);
		},
	};
	const view = mountSkills(root, ctx);
	return {
		root,
		view,
		calls,
		notes,
		state,
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

const flush = () => Bun.sleep(0);

test("two discovered skills draw two rows with their names and roots", async () => {
	const h = harness({
		ok: true,
		skills: [
			{ name: "deploy", description: "Deploy things", root: "/home/.agents/skills/deploy" },
			{ name: "review", description: "Review code", root: "/proj/.perch/skills/review" },
		],
	});
	try {
		await h.view.load();
		await flush();
		expect(all(h.root, "skills-row")).toHaveLength(2);
		const text = textOf(h.root);
		expect(text).toContain("deploy");
		expect(text).toContain("/home/.agents/skills/deploy");
		expect(text).toContain("Deploy things");
		expect(text).toContain("review");
		expect(text).toContain("/proj/.perch/skills/review");
		const count = find(h.root, "skills-count");
		expect(textOf(count)).toBe("Skills2");
		expect(count.children.map((kid) => textOf(kid))).toEqual(["Skills", "2"]);
		expect(text).not.toMatch(/SKILLS\s+\d/);
		expect(text).toContain("Extensions");
		expect(h.calls[0]?.[0]).toBe("skills.list");
	} finally {
		h.restore();
	}
});

test("skills head is sentence case; count is a separate muted value", () => {
	const source = readFileSync(new URL("./settings-skills.js", import.meta.url), "utf8");
	expect(source).toContain(".skills-pane .skills-count-value { color: var(--p-fg-3)");
	expect(source).toMatch(/\.skills-pane \.skills-count \{[^}]*text-transform: none/);
});

test("the empty list draws the exact sentence and nothing else", async () => {
	const h = harness({ ok: true, skills: [] });
	try {
		await h.view.load();
		await flush();
		expect(textOf(find(h.root, "skills-note"))).toBe(EMPTY_SKILLS);
		expect(all(h.root, "skills-row")).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a long description clamps to two lines and keeps the full text in title and DOM", async () => {
	const full = "Browser automation CLI for AI agents. ".repeat(8);
	const h = harness({ ok: true, skills: [{ name: "wide", description: full, root: "/a/long/root" }] });
	try {
		await h.view.load();
		await flush();
		const row = find(h.root, "skills-row");
		const description = find(row, "skills-description");
		expect(description.classList.contains("skills-clamp-2")).toBe(true);
		expect(description.getAttribute("title")).toBe(full);
		expect(description.textContent).toBe(full);
		expect(textOf(row)).toContain("wide");
		expect(textOf(row)).toContain("/a/long/root");
		const source = readFileSync(new URL("./settings-skills.js", import.meta.url), "utf8");
		expect(source).toContain(".skills-clamp-2 { display: -webkit-box;");
		expect(source).toContain("-webkit-line-clamp: 2; line-clamp: 2; overflow: clip;");
	} finally {
		h.restore();
	}
});

test("a row shrinks to the drawer width and a long root wraps rather than widening it", async () => {
	const root = "/Users/jyz/.agents/skills/an-exceptionally-long-folder-name/deep/SKILL.md";
	const h = harness({ ok: true, skills: [{ name: "long", description: "short", root }] });
	try {
		await h.view.load();
		await flush();
		const row = find(h.root, "skills-row");
		expect(find(row, "skills-name")).not.toBeNull();
		expect(find(row, "skills-description")).not.toBeNull();
		expect(find(row, "skills-root").textContent).toBe(root);
		const source = readFileSync(new URL("./settings-skills.js", import.meta.url), "utf8");
		expect(source).toMatch(/\.skills-row \{[^}]*min-width: 0;/);
		expect(source).toMatch(/\.skills-root \{[^}]*overflow-wrap: anywhere;/);
	} finally {
		h.restore();
	}
});

test("a discovery error is one line in the section, never a transcript note", async () => {
	const h = harness(new Error("skills.list needs a readable worktree"));
	try {
		await h.view.load();
		await flush();
		expect(textOf(find(h.root, "skills-note"))).toBe(
			"skills.list refused: skills.list needs a readable worktree",
		);
		expect(all(h.root, "skills-row")).toHaveLength(0);
		expect(h.calls[0]?.[2].quiet).toBe(true);
		expect(h.notes).toHaveLength(0);
		expect(h.state.error).toBeUndefined();
	} finally {
		h.restore();
	}
});
