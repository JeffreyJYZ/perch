// Terminal dock at the pty seam. No app launch, no network: the bridge is a stub with
// the same three-call shape and event names crust's pty plugin exposes.
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount, decodeFrame, gridSize, keyBytes } from "./terminal.js";

const MESSAGE = 'pty.open: "/bin/zsh" is not the terminal this app declared';

function harness({ openAnswer } = {}) {
	const savedDocument = globalThis.document;
	const head = make("head");
	const body = make("body");
	globalThis.document = { head, body, createElement: make, getElementById: () => null };
	const calls = [];
	const events = new Map();
	const notes = [];
	const crust = {
		invoke: async (...args) => {
			calls.push(args);
			if (args[1] === "open") return openAnswer ?? { ok: true, id: "pty-1", pid: 7 };
			return { ok: true };
		},
		listen: (name, fn) => {
			const list = events.get(name) ?? [];
			list.push(fn);
			events.set(name, list);
			return () => {
				const at = list.indexOf(fn);
				if (at >= 0) list.splice(at, 1);
			};
		},
	};
	const ctx = { crust, state: { set: (key) => notes.push(key) } };
	const api = mount(ctx, { resizeMs: 5 });
	return {
		api, calls, events, notes, body, head, ctx,
		count: (command) => calls.filter((call) => call[1] === command).length,
		fire: (name, data) => {
			for (const fn of events.get(name) ?? []) fn(data);
		},
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("open is called once with cols and rows; a second toggle does not open another pty", async () => {
	const h = harness();
	try {
		await h.api.toggle();
		expect(h.count("open")).toBe(1);
		expect(h.calls.find((call) => call[1] === "open")[2]).toEqual({ cols: 80, rows: 10 });
		expect(h.api.isOpen()).toBe(true);
		await h.api.toggle();
		expect(h.count("open")).toBe(1);
		expect(h.count("close")).toBe(1);
		expect(h.api.isOpen()).toBe(false);
	} finally {
		h.restore();
	}
});

test("a base64 pty-data frame decodes into the pre", async () => {
	const h = harness();
	try {
		await h.api.open();
		expect(Array.from(decodeFrame(btoa("hello")))).toEqual([104, 101, 108, 108, 111]);
		h.fire("pty-data", { id: "pty-1", chunk: btoa("hello") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("hello");
		h.fire("pty-data", { id: "pty-1", chunk: btoa(" world") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("hello world");
		// Frames for a pty this dock does not own never reach its transcript.
		h.fire("pty-data", { id: "pty-9", chunk: btoa("!") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("hello world");
	} finally {
		h.restore();
	}
});

test("a pty frame with SGR and CR is parsed into readable output, not dumped", async () => {
	const h = harness();
	try {
		await h.api.open();
		h.fire("pty-data", { id: "pty-1", chunk: btoa("\x1b[1m\x1b[36mready\x1b[0m\r\n") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("ready\n");
		h.fire("pty-data", { id: "pty-1", chunk: btoa("done\r\x1b[K") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("ready\n");
		h.fire("pty-data", { id: "pty-1", chunk: btoa("OK") });
		expect(textOf(find(h.body, "terminal-log"))).toBe("ready\nOK");
	} finally {
		h.restore();
	}
});

test("Enter in the labelled input writes a carriage return", async () => {
	const h = harness();
	try {
		await h.api.open();
		h.api.input.fire("keydown", { key: "Enter" });
		await Bun.sleep(0);
		expect(h.calls).toContainEqual(["pty", "write", { id: "pty-1", data: "\r" }]);
		expect(h.api.input.value).toBe("");
		h.api.input.fire("keydown", { key: "Backspace" });
		h.api.input.fire("keydown", { key: "c", ctrlKey: true });
		await Bun.sleep(0);
		expect(h.calls).toContainEqual(["pty", "write", { id: "pty-1", data: "\x7f" }]);
		expect(h.calls).toContainEqual(["pty", "write", { id: "pty-1", data: "\x03" }]);
	} finally {
		h.restore();
	}
});

test("closing writes pty.close; reopening starts a new pty", async () => {
	const h = harness();
	try {
		await h.api.open();
		await h.api.close();
		expect(h.calls).toContainEqual(["pty", "close", { id: "pty-1" }]);
		expect(h.count("close")).toBe(1);
		expect(h.api.host.hidden).toBe(true);
		expect(h.events.get("pty-data")).toHaveLength(0); // listener detached
		await h.api.open();
		expect(h.count("open")).toBe(2);
		expect(textOf(find(h.body, "terminal-log"))).toBe("");
	} finally {
		h.restore();
	}
});

test("a refusal draws the plugin's message verbatim in the dock, never as a note", async () => {
	const h = harness({ openAnswer: { ok: false, code: "program-not-allowed", message: MESSAGE } });
	try {
		await h.api.open();
		expect(textOf(find(h.body, "terminal-error"))).toBe(MESSAGE);
		expect(h.api.host.hidden).toBe(false);
		expect(h.notes).toEqual([]);
		expect(h.api.isOpen()).toBe(false);
	} finally {
		h.restore();
	}
});

test("resize is debounced to one pty.resize with the pane's grid", async () => {
	const h = harness();
	try {
		await h.api.open();
		h.api.resize();
		h.api.resize();
		expect(h.count("resize")).toBe(0);
		await Bun.sleep(25);
		expect(h.count("resize")).toBe(1);
		expect(h.calls.find((call) => call[1] === "resize")[2]).toEqual({
			id: "pty-1", cols: 80, rows: 10,
		});
	} finally {
		h.restore();
	}
});

test("the dock self-mounts its CSS link and names both the log and the input", async () => {
	const h = harness();
	try {
		expect(h.head.children.some((node) => node.href === "/ui/terminal.css")).toBe(true);
		expect(find(h.body, "terminal-log").getAttribute("role")).toBe("log");
		expect(find(h.body, "terminal-log").getAttribute("aria-label")).toBe("Terminal output");
		expect(h.api.input.getAttribute("aria-label")).toBe("Terminal input");
	} finally {
		h.restore();
	}
});

test("pure helpers: grid size from pixels and control bytes from keys", () => {
	expect(gridSize({ width: 800, height: 160 })).toEqual({ cols: 100, rows: 10 });
	expect(gridSize(undefined)).toEqual({ cols: 80, rows: 10 });
	expect(keyBytes({ key: "Enter" })).toBe("\r");
	expect(keyBytes({ key: "Backspace" })).toBe("\x7f");
	expect(keyBytes({ key: "c", ctrlKey: true })).toBe("\x03");
	expect(keyBytes({ key: "`", metaKey: true, shiftKey: true })).toBe(null);
});
