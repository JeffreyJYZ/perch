import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { mountWorktrees } from "./settings-worktrees.js";

const sessions = [
	{ id: "s1", worktree: "/repo/main" },
	{ id: "s2", worktree: "/repo/main" },
	{ id: "s3", worktree: "/repo/wave" },
	{ id: "s4", worktree: "" },
];

function harness(list = sessions) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	globalThis.document = { createElement: make, activeElement: null };
	const crustCalls = [];
	globalThis.window = {
		crust: { invoke: async (...args) => { crustCalls.push(args); return { ok: true }; } },
	};
	const moves = [];
	const commands = [];
	const settings = {};
	const state = {
		activeId: "s3",
		sessions: list,
		get: (key) =>
			key === "sessions" ? list : key === "activeId" ? "s3" : key === "settings" ? settings : undefined,
	};
	const ctx = {
		state,
		invoke: async (name, args) => { moves.push([name, args]); return { id: args.id }; },
		command: (name, payload) => {
			commands.push([name, payload]);
			Object.assign(settings, payload);
			return Promise.resolve();
		},
	};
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
		w, state, moves, commands, settings, crustCalls, rows, byAria,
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

test("the filter appears only with two or more worktrees", () => {
	const one = harness([{ id: "a", worktree: "/repo/alpha", title: "Alpha" }]);
	try {
		one.render();
		expect(all(one.w.element, "worktree-filter")[0].hidden).toBe(true);
	} finally {
		one.restore();
	}
	const two = harness([
		{ id: "a", worktree: "/repo/alpha", title: "Alpha" },
		{ id: "b", worktree: "/repo/beta", title: "Beta" },
	]);
	try {
		two.render();
		expect(all(two.w.element, "worktree-filter")[0].hidden).toBe(false);
	} finally {
		two.restore();
	}
});

test("typing alpha leaves the alpha row; clearing restores both", () => {
	const h = harness([
		{ id: "a", worktree: "/repo/alpha", title: "Alpha task" },
		{ id: "b", worktree: "/repo/beta", title: "Beta task" },
	]);
	try {
		h.render();
		expect(h.rows()).toHaveLength(2);
		const input = all(h.w.element, "worktree-filter-input")[0];
		input.value = "alpha";
		input.fire("input");
		expect(h.rows()).toHaveLength(1);
		expect(textOf(h.rows()[0])).toContain("/repo/alpha");
		input.value = "";
		input.fire("input");
		expect(h.rows()).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("starring writes the path and unstarring removes it", async () => {
	const h = harness();
	try {
		h.render();
		h.byAria("Star /repo/main").fire("click");
		await Bun.sleep(0);
		expect(h.commands.at(-1)).toEqual(["settings.save", { defaultWorktree: "/repo/main" }]);
		expect(textOf(h.rows()[0])).toContain("DEFAULT");
		h.byAria("Unstar /repo/main").fire("click");
		await Bun.sleep(0);
		expect(h.commands.at(-1)).toEqual(["settings.save", { defaultWorktree: "" }]);
		expect(h.settings.defaultWorktree).toBe("");
	} finally {
		h.restore();
	}
});
