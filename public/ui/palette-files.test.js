/** The Files section: one debounced search, stale answers dropped, one open path. */
import { expect, test } from "bun:test";
import { make, find, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountPalette } from "./palette.js";

async function harness({ backend = {}, sessions = [] } = {}) {
	const savedDocument = globalThis.document;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	doc = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: () => null,
	};
	globalThis.document = doc;
	const listeners = new Set();
	const ctx = {
		searchDelay: 0,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	state.set("sessions", sessions);
	const calls = [];
	const issued = [];
	ctx.invoke = async (name, args = {}) => {
		calls.push([name, args]);
		const value = backend[name];
		return typeof value === "function" ? value(args) : value;
	};
	ctx.command = (name, payload) => {
		issued.push([name, payload]);
	};
	const palette = mountPalette(node("div"), ctx);
	return {
		palette,
		calls,
		issued,
		type(query) {
			palette.input.value = query;
			palette.input.fire("input");
		},
		close() {
			palette.close();
			globalThis.document = savedDocument;
		},
	};
}

const fileRows = (h) => h.palette.rows().filter((row) => row.getAttribute("aria-label")?.startsWith("src/"));
const marksIn = (row) =>
	(find(row, "pick-label")?.children ?? []).filter((node) => node.tagName === "mark").map(textOf);

test("two paths answer one search and a chosen path opens through file.open once", async () => {
	const h = await harness({
		backend: { "files.search": () => ({ ok: true, paths: ["src/alpha.ts", "src/alpine.ts"] }) },
	});
	try {
		h.palette.open();
		h.type("al");
		await Bun.sleep(5);
		expect(h.calls.filter(([name]) => name === "files.search")).toEqual([
			["files.search", { id: "s1", query: "al", limit: 20 }],
		]);
		expect(fileRows(h).map((row) => row.getAttribute("aria-label"))).toEqual([
			"src/alpha.ts",
			"src/alpine.ts",
		]);
		fileRows(h)[0].click();
		expect(h.issued).toEqual([["file.open", { path: "src/alpha.ts" }]]);
	} finally {
		h.close();
	}
});

test("a one-character query sends no search", async () => {
	const h = await harness({
		backend: { "files.search": () => ({ ok: true, paths: ["src/alpha.ts"] }) },
	});
	try {
		h.palette.open();
		h.type("a");
		await Bun.sleep(5);
		expect(h.calls.filter(([name]) => name === "files.search")).toEqual([]);
	} finally {
		h.close();
	}
});

test("an out-of-order answer for an older query is ignored", async () => {
	let resolveOld;
	let resolveNew;
	const backend = {
		"files.search": (args) =>
			new Promise((resolve) => {
				if (args.query === "ab") resolveOld = () => resolve({ ok: true, paths: ["src/abc-old.ts"] });
				else resolveNew = () => resolve({ ok: true, paths: ["src/abc-new.ts"] });
			}),
	};
	const h = await harness({ backend });
	try {
		h.palette.open();
		h.type("ab");
		await Bun.sleep(5);
		expect(typeof resolveOld).toBe("function");
		h.type("abc");
		await Bun.sleep(5);
		expect(typeof resolveNew).toBe("function");
		resolveNew();
		await Bun.sleep(5);
		expect(fileRows(h).map((row) => row.getAttribute("aria-label"))).toEqual(["src/abc-new.ts"]);
		resolveOld();
		await Bun.sleep(5);
		expect(fileRows(h).map((row) => row.getAttribute("aria-label"))).toEqual(["src/abc-new.ts"]);
	} finally {
		h.close();
	}
});

test("mark wraps only the match; aria-label keeps the full text", async () => {
	const h = await harness({ sessions: [{ id: "sX", title: "Alpha", worktree: "w" }] });
	try {
		h.palette.open();
		h.type("al");
		const session = h.palette.rows().find((row) => row.getAttribute("aria-label") === "Alpha · w");
		expect(session).toBeTruthy();
		expect(marksIn(session)).toEqual(["Al"]);
		expect(textOf(session.children[0])).toBe("Alpha · w");
		h.type("compact");
		const action = h.palette.rows().find((row) => row.getAttribute("aria-label") === "Compact");
		expect(marksIn(action)).toEqual(["Compact"]);
	} finally {
		h.close();
	}
});
