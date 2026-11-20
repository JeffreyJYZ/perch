import { expect, test } from "bun:test";
import { make, find, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { createCommander } from "./commands.js";
import { mount as mountPalette, ACTIONS } from "./palette.js";
import { mount as mountKeys } from "./keys.js";

async function harness({ backend = {}, sessions = [], turn = "idle" } = {}) {
	const savedDocument = globalThis.document;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	const prompt = node("textarea");
	doc = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) => (id === "prompt" ? prompt : null),
	};
	globalThis.document = doc;
	const listeners = new Set();
	const ctx = {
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
	state.set("turn", turn);
	state.set("sessions", sessions);
	const root = node("div");
	mountTranscript(root, ctx);
	const calls = [];
	const invoke = async (name, args = {}) => {
		calls.push([name, args]);
		if (Object.hasOwn(backend, name)) {
			const value = backend[name];
			return typeof value === "function" ? value(args) : value;
		}
		return undefined;
	};
	const ctxCommand = createCommander({
		ctx,
		invoke,
		note: (text) => state.set("items", [...state.get("items"), { kind: "note", text }]),
		controls: { poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 } },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	const issued = [];
	ctx.command = (name, payload) => {
		issued.push([name, payload]);
		return ctxCommand(name, payload);
	};
	const host = node("div");
	const palette = mountPalette(host, ctx);
	const controls = { palette };
	const keyListeners = [];
	mountKeys(
		{
			addEventListener(type, fn) {
				if (type === "keydown") keyListeners.push(fn);
			},
		},
		ctx,
		controls,
	);
	const fire = (key, mods = {}) => {
		const event = { key, preventDefault() {}, ...mods };
		for (const fn of keyListeners) fn(event);
	};
	return {
		doc,
		host,
		palette,
		prompt,
		root,
		calls,
		issued,
		fire,
		close: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("⌘K opens with focus in the input; a shifted chord with text in the composer does not", async () => {
	const h = await harness();
	try {
		h.fire("k", { metaKey: true });
		expect(h.palette.isOpen()).toBe(true);
		expect(h.doc.activeElement).toBe(h.palette.input);
		h.palette.close();
		h.fire("k", { ctrlKey: true });
		expect(h.palette.isOpen()).toBe(true);
		h.palette.close();
		h.prompt.value = "unfinished draft";
		h.fire("k", { metaKey: true, shiftKey: true });
		expect(h.palette.isOpen()).toBe(false);
	} finally {
		h.close();
	}
});

test("typing filters the rows by a literal case-insensitive substring", async () => {
	const h = await harness();
	try {
		h.fire("k", { metaKey: true });
		h.palette.input.value = "COMPACT";
		h.palette.input.fire("input");
		expect(h.palette.rows()).toHaveLength(1);
		expect(textOf(h.palette.rows()[0])).toContain("Compact");
	} finally {
		h.close();
	}
});

test("Enter runs a palette action and closes", async () => {
	const h = await harness();
	try {
		h.fire("k", { metaKey: true });
		h.palette.input.value = "compact";
		h.palette.input.fire("input");
		h.palette.input.fire("keydown", { key: "Enter" });
		await Bun.sleep(0);
		expect(h.calls).toContainEqual(["compact", { id: "s1" }]);
		expect(h.palette.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.prompt);
	} finally {
		h.close();
	}
});

test("Esc closes without running and Tab keeps focus inside", async () => {
	const h = await harness();
	try {
		h.fire("k", { metaKey: true });
		h.palette.input.fire("keydown", { key: "Tab" });
		expect(h.doc.activeElement).toBe(h.palette.input);
		h.palette.input.fire("keydown", { key: "Escape" });
		expect(h.palette.isOpen()).toBe(false);
		expect(h.calls).toHaveLength(0);
		expect(h.doc.activeElement).toBe(h.prompt);
	} finally {
		h.close();
	}
});

test("a refusal is drawn verbatim by the same note path the buttons use", async () => {
	const h = await harness({
		backend: { compact: { ok: false, reason: "the last finished turn wrote no files" } },
	});
	try {
		h.fire("k", { metaKey: true });
		h.palette.input.value = "compact";
		h.palette.input.fire("input");
		h.palette.input.fire("keydown", { key: "Enter" });
		await Bun.sleep(0);
		expect(textOf(find(h.root, "tr-command"))).toBe(
			"COMMANDthe last finished turn wrote no files",
		);
	} finally {
		h.close();
	}
});

test("sessions follow the actions and a running one carries the marker", async () => {
	const h = await harness({
		sessions: [{ id: "s1", title: "One", worktree: "w" }],
		turn: "running",
	});
	try {
		h.fire("k", { metaKey: true });
		expect(h.palette.rows()).toHaveLength(ACTIONS.length + 1);
		const last = h.palette.rows().at(-1);
		expect(textOf(last)).toContain("One");
		expect(textOf(last)).toContain("w");
		expect(textOf(last)).toContain("RUNNING");
		last.fire("click");
		await Bun.sleep(0);
		expect(h.issued).toContainEqual(["session.open", { id: "s1" }]);
	} finally {
		h.close();
	}
});
