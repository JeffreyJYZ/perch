import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { mountWorktrees } from "./settings-worktrees.js";

const sessions = [
	{ id: "s1", worktree: "/repo/main" },
	{ id: "s2", worktree: "/repo/main" },
	{ id: "s3", worktree: "/repo/wave" },
	{ id: "s4", worktree: "" },
];

function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	globalThis.document = { createElement: make, activeElement: null };
	const crustCalls = [];
	globalThis.window = {
		crust: { invoke: async (...args) => { crustCalls.push(args); return { ok: true }; } },
	};
	const moves = [];
	const state = {
		activeId: "s3",
		sessions,
		get: (key) => (key === "sessions" ? sessions : key === "activeId" ? "s3" : undefined),
	};
	const ctx = { state, invoke: async (name, args) => { moves.push([name, args]); return { id: args.id }; } };
	const w = mountWorktrees(ctx);
	const rows = () => w.element.children.find((n) => n.className === "worktree-list").children;
	const byAria = (label) => {
		const walk = (node) => {
			if (node.getAttribute?.("aria-label") === label) return node;
			for (const kid of node.children ?? []) {
				const hit = walk(kid);
				if (hit) return hit;
			}
			return null;
		};
		return walk(w.element);
	};
	return {
		w, state, moves, crustCalls, rows, byAria,
		render: () => w.render(),
		restore: () => { globalThis.document = savedDocument; globalThis.window = savedWindow; },
	};
}

test("distinct worktrees are listed once with their session counts", () => {
	const h = harness();
	try {
		h.render();
		expect(h.rows()).toHaveLength(2);
		expect(textOf(h.rows()[0])).toContain("/repo/main (2)");
		expect(textOf(h.rows()[1])).toContain("/repo/wave (1)");
	} finally {
		h.restore();
	}
});

test("Switch moves the active session through session.move", async () => {
	const h = harness();
	try {
		h.render();
		h.byAria("Switch to /repo/main").fire("click");
		await Bun.sleep(0);
		expect(h.moves).toEqual([["session.move", { id: "s3", worktree: "/repo/main" }]]);
	} finally {
		h.restore();
	}
});

test("Reveal calls the crust opener plugin once with the worktree path", async () => {
	const h = harness();
	try {
		h.render();
		h.byAria("Reveal /repo/wave").fire("click");
		await Bun.sleep(0);
		expect(h.crustCalls).toEqual([["opener", "openPath", { path: "/repo/wave" }]]);
	} finally {
		h.restore();
	}
});

test("no active session makes Switch refuse instead of calling session.move", () => {
	const h = harness();
	try {
		h.state.get = (key) => (key === "sessions" ? sessions : undefined);
		h.state.activeId = "";
		h.render();
		h.byAria("Switch to /repo/main").fire("click");
		expect(h.moves).toHaveLength(0);
	} finally {
		h.restore();
	}
});
