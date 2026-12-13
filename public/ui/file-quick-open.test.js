/** Quick-open: real files.search, honest cap, Home makes no request, preview open path. */
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountPalette } from "./palette.js";
import { QUERY_LIMIT, VISIBLE } from "./file-quick-open.js";

function harness({ activeId = "s1", sessions = [{ id: "s1", worktree: "/repo/main" }],
	search = () => ({ ok: true, paths: [] }) } = {}) {
	const savedDoc = globalThis.document;
	const savedWin = globalThis.window;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => { doc.activeElement = n; };
		return n;
	};
	doc = {
		body: node("body"), head: node("head"), documentElement: node("html"),
		activeElement: null, createElement: node, getElementById: () => null,
		querySelector: () => null, addEventListener() {},
	};
	globalThis.document = doc;
	const calls = [];
	const previewCalls = [];
	globalThis.window = { crust: { invoke: async (ns, cmd, args) => {
		previewCalls.push([ns, cmd, args]);
		return { ok: true };
	} } };
	const listeners = new Set();
	const ctx = {
		searchDelay: 0,
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		emit() {}, command() {}, state: null,
	};
	mountState({}, ctx);
	ctx.state.set("activeId", activeId);
	ctx.state.set("sessions", sessions);
	ctx.invoke = async (name, args = {}) => {
		calls.push([name, args]);
		return search(args);
	};
	const palette = mountPalette(node("div"), ctx);
	const quick = ctx.fileQuickOpen;
	return {
		palette, quick, calls, previewCalls,
		type(query) { quick.input.value = query; quick.input.fire("input"); },
		searchCalls: () => calls.filter(([name]) => name === "files.search"),
		restore() { globalThis.document = savedDoc; globalThis.window = savedWin; },
	};
}

test("typing queries the real files.search with the active session and cap", async () => {
	const h = harness({ search: () => ({ ok: true, paths: ["src/alpha.ts", "src/alpine.ts"] }) });
	try {
		h.quick.open();
		h.type("al");
		await Bun.sleep(5);
		expect(h.searchCalls()).toEqual([["files.search", { id: "s1", query: "al", limit: QUERY_LIMIT }]]);
		expect(h.quick.rows().map((row) => row.getAttribute("aria-label"))).toEqual([
			"src/alpha.ts", "src/alpine.ts",
		]);
	} finally {
		h.restore();
	}
});

test("the status hint follows the query state", async () => {
	let paths = ["src/alpha.ts"];
	const h = harness({ search: () => ({ ok: true, paths }) });
	try {
		h.quick.open();
		expect(textOf(h.quick.status)).toBe("Type a path to filter files.");
		h.type("al");
		await Bun.sleep(5);
		expect(textOf(h.quick.status)).toBe("Press Enter to open the selected file.");
		h.type("");
		expect(textOf(h.quick.status)).toBe("Type a path to filter files.");
		paths = [];
		h.type("zz");
		await Bun.sleep(5);
		expect(textOf(h.quick.status)).toBe("No matches. Try a different file name.");
	} finally {
		h.restore();
	}
});

test("Home says Open a session first and makes no request", async () => {
	const h = harness({ activeId: null, sessions: [] });
	try {
		h.quick.open();
		expect(textOf(h.quick.status)).toBe("Open a session first.");
		h.type("al");
		await Bun.sleep(5);
		expect(h.searchCalls()).toEqual([]);
		expect(textOf(h.quick.status)).toBe("Open a session first.");
	} finally {
		h.restore();
	}
});

test("a result set past the visible cap shows the hidden count", async () => {
	const paths = Array.from({ length: VISIBLE + 3 }, (_, i) => `src/file-${i}.ts`);
	const h = harness({ search: () => ({ ok: true, paths }) });
	try {
		h.quick.open();
		h.type("file");
		await Bun.sleep(5);
		expect(h.quick.rows()).toHaveLength(VISIBLE);
		expect(textOf(h.quick.more)).toBe("3 more");
	} finally {
		h.restore();
	}
});

test("Enter opens the chosen file through the preview path and closes", async () => {
	const h = harness({ search: () => ({ ok: true, paths: ["src/alpha.ts"] }) });
	try {
		h.quick.open();
		h.type("al");
		await Bun.sleep(5);
		h.quick.input.fire("keydown", { key: "Enter" });
		await Bun.sleep(0);
		expect(h.previewCalls).toEqual([["preview", "show", { path: "/repo/main/src/alpha.ts" }]]);
		expect(h.quick.isOpen()).toBe(false);
	} finally {
		h.restore();
	}
});

test("Arrow keys move the active row without opening a file", async () => {
	const h = harness({ search: () => ({ ok: true, paths: ["src/a.ts", "src/b.ts"] }) });
	try {
		h.quick.open();
		h.type("a");
		await Bun.sleep(5);
		const [first, second] = h.quick.rows();
		expect(first.classList.contains("file-quick-open-active")).toBe(true);
		h.quick.input.fire("keydown", { key: "ArrowDown" });
		expect(second.classList.contains("file-quick-open-active")).toBe(true);
		expect(h.previewCalls).toEqual([]);
	} finally {
		h.restore();
	}
});

test("Escape closes with no preview call", async () => {
	const h = harness();
	try {
		h.quick.open();
		expect(h.quick.isOpen()).toBe(true);
		h.quick.input.fire("keydown", { key: "Escape" });
		expect(h.quick.isOpen()).toBe(false);
		expect(h.previewCalls).toEqual([]);
	} finally {
		h.restore();
	}
});

test("the palette Go to file row opens the dialog", async () => {
	const h = harness();
	try {
		h.palette.open();
		const row = h.palette.rows().find((r) => r.getAttribute("aria-label") === "Go to file…");
		expect(row).toBeTruthy();
		row.fire("click");
		await Bun.sleep(0);
		expect(h.quick.isOpen()).toBe(true);
	} finally {
		h.restore();
	}
});
