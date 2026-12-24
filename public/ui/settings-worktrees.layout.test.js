// The row is two flex items: a shrinking path and one unbreakable action cluster.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountWorktrees } from "./settings-worktrees.js";

let savedDocument;
let savedWindow;

function mountRow() {
	const state = {
		activeId: "s1",
		sessions: [{ id: "s1", title: "Captured", worktree: "/repo/main" }],
		settings: {},
		get(key) {
			return this[key];
		},
	};
	const ctx = {
		state,
		invoke: async () => ({}),
		command: async () => ({}),
	};
	const pane = mountWorktrees(ctx);
	pane.render();
	const list = pane.element.children.find((node) => node.className === "worktree-list");
	return { row: list.children[0], pane };
}

beforeEach(() => {
	savedDocument = globalThis.document;
	savedWindow = globalThis.window;
	globalThis.document = { createElement: make, activeElement: null };
	globalThis.window = { crust: { invoke: async () => ({}) } };
});

afterEach(() => {
	globalThis.document = savedDocument;
	globalThis.window = savedWindow;
});

test("the row holds the path and one action cluster, never four loose buttons", () => {
	const { row } = mountRow();
	expect(row.children.map((node) => node.className)).toEqual(["worktree-name", "worktree-actions"]);
	const cluster = row.children[1];
	expect(cluster.children.map((node) => node.getAttribute("aria-label"))).toEqual([
		"Star /repo/main",
		"Switch to /repo/main",
		"Reveal /repo/main",
		"Remove /repo/main",
	]);
	expect(cluster.children[3].disabled).toBe(true);
});

test("the sole worktree has no starred default, so Remove stays disabled", () => {
	const { row, pane } = mountRow();
	const cluster = row.children[1];
	expect(cluster.children[3].disabled).toBe(true);
	pane.render();
	expect(cluster.children[3].disabled).toBe(true);
});
