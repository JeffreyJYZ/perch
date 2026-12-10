// The Worktrees card with no rows: a stated empty state, not a head over a void.
// The sentence names what is missing and what creates one, and the card's box is
// its head plus that copy, with no reserved block underneath.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { find, make, textOf } from "./test-dom.js";
import { WORKTREES_EMPTY, mountWorktrees } from "./settings-worktrees.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function harness(sessions) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
	const state = {
		sessions,
		get: (key) => (key === "sessions" ? sessions : key === "settings" ? {} : undefined),
	};
	const w = mountWorktrees({
		state,
		invoke: async () => ({ ok: true }),
		command: () => Promise.resolve(),
	});
	return {
		w,
		rows: () => w.element.children.find((node) => node.className === "worktree-list").children,
		render: () => w.render(),
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("an empty list states what is missing and what creates one", () => {
	const h = harness([]);
	try {
		h.render();
		const copy = find(h.w.element, "settings-empty");
		expect(copy).not.toBeNull();
		expect(copy.hidden).toBe(false);
		expect(textOf(copy)).toBe(WORKTREES_EMPTY);
		expect(h.rows()).toHaveLength(0);
		// Head and copy are the only blocks: no filter row, no note, no reserved box.
		const blocks = h.w.element.children.filter(
			(node) =>
				!node.hidden && node.className !== "worktree-list" && node.className !== "field-hint control-note",
		);
		expect(blocks.map((node) => node.className)).toEqual(["field-label", "settings-empty"]);
	} finally {
		h.restore();
	}
});

test("the card's height is head plus copy: no fixed height on either", () => {
	const rule = block(
		read("./settings-empty.css"),
		"#settings .settings .settings-models > .settings-empty,\n#settings .settings .settings-worktrees > .settings-empty",
	);
	expect(rule).not.toMatch(/(?:^|[;{])\s*(?:min-)?height\s*:/);
});

test("a listed worktree keeps the empty sentence out of the card", () => {
	const h = harness([{ id: "s1", worktree: "/repo/main" }]);
	try {
		h.render();
		expect(find(h.w.element, "settings-empty").hidden).toBe(true);
	} finally {
		h.restore();
	}
});
