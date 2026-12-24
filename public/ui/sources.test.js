/** Sources at the module seam: fake DOM, no app launch, no bridge call, no network. */
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { marker, mount, touchedPaths } from "./sources.js";

function setup(items, activeId = "s1") {
	const savedDocument = globalThis.document;
	const pane = make("div");
	globalThis.document = { createElement: make };
	const listeners = new Set();
	const calls = [];
	const state = {
		get: (key) => (key === "items" ? items : key === "activeId" ? activeId : undefined),
	};
	const ctx = {
		state,
		invoke: async (name, args) => {
			calls.push([name, args]);
		},
		subscribe(fn) {
			listeners.add(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
	};
	return {
		ctx,
		calls,
		pane,
		restore() {
			globalThis.document = savedDocument;
		},
		switchTo(nextItems, id) {
			items = nextItems;
			activeId = id;
			ctx.emit(["items", "activeId"]);
		},
	};
}

const tool = (name, target) => ({
	kind: "tool",
	id: `${name}:${target}`,
	name,
	target,
	status: "ok",
	output: "{}",
});

test("two reads of one path draw one row with read 2", () => {
	const h = setup([tool("read", "src/a.ts"), tool("read", "src/a.ts")]);
	try {
		mount(h.pane, h.ctx, { openPath() {} });
		const rows = all(h.pane, "source-row");
		expect(rows).toHaveLength(1);
		expect(textOf(find(rows[0], "source-path"))).toBe("src/a.ts");
		expect(textOf(find(rows[0], "source-count"))).toBe("read 2");
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a write sorts above a read and keeps the edited marker", () => {
	const h = setup([tool("read", "src/read.ts"), tool("write", "src/write.ts")]);
	try {
		mount(h.pane, h.ctx, { openPath() {} });
		const rows = all(h.pane, "source-row");
		expect(rows).toHaveLength(2);
		expect(textOf(find(rows[0], "source-path"))).toBe("src/write.ts");
		expect(textOf(find(rows[0], "source-count"))).toBe("edited 1");
		expect(textOf(find(rows[1], "source-count"))).toBe("read 1");
	} finally {
		h.restore();
	}
});

test("clicking a row calls the file viewer with that path", () => {
	const opened = [];
	const h = setup([tool("read", "src/a.ts")]);
	try {
		mount(h.pane, h.ctx, { openPath: (path, from) => opened.push([path, from]) });
		const button = find(h.pane, "source-path");
		button.click();
		expect(opened).toHaveLength(1);
		expect(opened[0][0]).toBe("src/a.ts");
		expect(opened[0][1]).toBe(button);
	} finally {
		h.restore();
	}
});

test("a session switch clears a previous session's rows", () => {
	const h = setup([tool("read", "src/a.ts")]);
	try {
		mount(h.pane, h.ctx, { openPath() {} });
		expect(all(h.pane, "source-row")).toHaveLength(1);
		h.switchTo([], "s2");
		expect(all(h.pane, "source-row")).toHaveLength(0);
		const empty = find(h.pane, "source-empty");
		expect(empty.hidden).toBe(false);
		expect(textOf(empty)).toBe("No files touched yet. Run a turn to see files here.");
	} finally {
		h.restore();
	}
});

test("a glob is not a file and an empty session has one muted line", () => {
	const h = setup([tool("glob", "src/**/*.ts")]);
	try {
		mount(h.pane, h.ctx, { openPath() {} });
		expect(all(h.pane, "source-row")).toHaveLength(0);
		expect(textOf(find(h.pane, "source-empty"))).toBe("No files touched yet. Run a turn to see files here.");
		h.switchTo([tool("edit", "src/b.ts")], "s1");
		expect(all(h.pane, "source-row")).toHaveLength(1);
		expect(textOf(find(h.pane, "source-path"))).toBe("src/b.ts");
	} finally {
		h.restore();
	}
});

test("the marker reads edited or read plus the call count", () => {
	expect(marker({ path: "a", count: 2, edited: false })).toBe("read 2");
	expect(marker({ path: "a", count: 1, edited: true })).toBe("edited 1");
	expect(touchedPaths([{ kind: "note", text: "src/a.ts" }])).toEqual([]);
});
