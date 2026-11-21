import { expect, test } from "bun:test";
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
		expect(textOf(find(h.root, "skills-count"))).toBe("SKILLS 2");
		expect(text).toContain("Extensions");
		expect(h.calls[0]?.[0]).toBe("skills.list");
	} finally {
		h.restore();
	}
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
