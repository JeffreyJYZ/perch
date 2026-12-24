import { expect, test } from "bun:test";
import { GLYPH, mount } from "./todo-pill.js";

function make(tag) {
	return {
		tagName: tag,
		children: [],
		listeners: {},
		attrs: {},
		className: "",
		textContent: "",
		hidden: false,
		value: "",
		type: "",
		append(...kids) {
			for (const kid of kids) kid.parentNode = this;
			this.children.push(...kids);
		},
		replaceChildren(...kids) {
			for (const kid of kids) kid.parentNode = this;
			this.children = kids;
		},
		insertBefore(node, ref) {
			const at = this.children.indexOf(ref);
			this.children.splice(at < 0 ? this.children.length : at, 0, node);
			node.parentNode = this;
		},
		setAttribute(key, value) {
			this.attrs[key] = String(value);
			this[key] = value;
		},
		getAttribute(key) {
			return this.attrs[key] ?? null;
		},
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		},
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
		focus() {
			this.focused = true;
		},
	};
}

function find(node, cls) {
	if ((node.className || "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children || []) {
		const hit = find(kid, cls);
		if (hit) return hit;
	}
	return null;
}

const item = (text, status = "pending") => ({ text, status });
const five = [
	item("one", "completed"),
	item("two", "completed"),
	item("three", "in_progress"),
	item("four"),
	item("five"),
];
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(lists) {
	const root = make("div");
	const form = make("form");
	const ta = make("textarea");
	form.append(ta);
	root.append(form);
	const calls = [];
	const listeners = [];
	const state = { activeId: "s1", turn: "idle" };
	const ctx = {
		state,
		invoke(name, args) {
			calls.push({ name, args });
			return Promise.resolve({ ok: true, items: lists[args.id] ?? [] });
		},
		subscribe(fn) {
			listeners.push(fn);
		},
	};
	const ui = mount(root, ctx, ta);
	return { root, form, ta, ctx, calls, listeners, state, ui };
}

async function withDoc(fn) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = previous;
	}
}

test("two of five completed renders 2/5 todos", async () => {
	await withDoc(async () => {
		const { ui, calls, form, ta } = harness({ s1: five });
		await settle();
		expect(ui.pill.textContent).toBe("2/5 todos");
		expect(ui.pill.hidden).toBe(false);
		expect(form.children[0]).toBe(ui.line); // above the textarea
		expect(form.children[1]).toBe(ta);
		expect(calls[0]).toEqual({ name: "todo.list", args: { id: "s1" } });
	});
});

test("an empty list hides the pill and no active session reads nothing", async () => {
	await withDoc(async () => {
		const { ui, calls, state } = harness({ s1: [] });
		await settle();
		expect(ui.pill.hidden).toBe(true);
		expect(ui.pill.textContent).toBe("0/0 todos");
		state.activeId = null;
		ui.refresh();
		await settle();
		expect(ui.pill.hidden).toBe(true);
		expect(calls.at(-1)).toEqual({ name: "todo.list", args: { id: "s1" } });
	});
});

test("a click draws five rows with the right glyphs and emphasises the active one", async () => {
	await withDoc(async () => {
		const { ui } = harness({ s1: five });
		await settle();
		ui.pill.fire("click");
		expect(ui.panel.hidden).toBe(false);
		expect(ui.pill.getAttribute("aria-expanded")).toBe("true");
		expect(ui.list.children).toHaveLength(5);
		expect(ui.list.children.map((row) => find(row, "todo-glyph").textContent)).toEqual([
			GLYPH.completed,
			GLYPH.completed,
			GLYPH.in_progress,
			GLYPH.pending,
			GLYPH.pending,
		]);
		expect(find(ui.list.children[2], "todo-row-active")).toBe(ui.list.children[2]);
		expect(find(ui.list.children[0], "todo-text").textContent).toBe("one");
	});
});

test("Escape closes the popover and returns focus to the pill", async () => {
	await withDoc(async () => {
		const { ui } = harness({ s1: five });
		await settle();
		ui.pill.fire("click");
		ui.panel.fire("keydown", { key: "Escape" });
		expect(ui.panel.hidden).toBe(true);
		expect(ui.pill.getAttribute("aria-expanded")).toBe("false");
		expect(ui.pill.focused).toBe(true);
	});
});

test("an idle event reloads a new list without a poll", async () => {
	await withDoc(async () => {
		let current = [item("old")];
		const { ui, ctx, listeners, state } = harness({ s1: current });
		ctx.invoke = () => Promise.resolve({ ok: true, items: current });
		await settle();
		expect(ui.pill.textContent).toBe("0/1 todos");
		current = five;
		state.turn = "idle";
		for (const fn of listeners) fn(["turn"]);
		await settle();
		expect(ui.pill.textContent).toBe("2/5 todos");
	});
});

test("a session switch reloads that session's worktree list", async () => {
	await withDoc(async () => {
		const { ui, calls, listeners, state } = harness({ s1: [item("alpha")], s2: five });
		await settle();
		expect(ui.pill.textContent).toBe("0/1 todos");
		state.activeId = "s2";
		for (const fn of listeners) fn(["activeId"]);
		await settle();
		expect(calls.at(-1)).toEqual({ name: "todo.list", args: { id: "s2" } });
		expect(ui.pill.textContent).toBe("2/5 todos");
	});
});
