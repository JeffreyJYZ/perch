import { expect, test } from "bun:test";
import { GOAL_EDIT, GOAL_LINE, mount } from "./goal-line.js";

function make(tag) {
	return {
		tagName: tag,
		children: [],
		listeners: {},
		className: "",
		textContent: "",
		hidden: false,
		value: "",
		id: "",
		append(...kids) {
			for (const kid of kids) kid.parentNode = this;
			this.children.push(...kids);
		},
		insertBefore(node, ref) {
			const at = this.children.indexOf(ref);
			this.children.splice(at < 0 ? this.children.length : at, 0, node);
			node.parentNode = this;
		},
		setAttribute(key, value) {
			this[key] = value;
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(goalValue) {
	const root = make("div");
	const form = make("form");
	const ta = make("textarea");
	form.append(ta);
	root.append(form);
	const calls = [];
	const listeners = [];
	const ctx = {
		state: { activeId: "s1" },
		invoke(name, args) {
			calls.push({ name, args });
			const goal = args.op === "get" ? goalValue : args.op === "clear" ? null : args.text;
			return Promise.resolve({ ok: true, goal });
		},
		subscribe(fn) {
			listeners.push(fn);
		},
	};
	const ui = mount(root, ctx, ta);
	return { root, form, ta, ctx, calls, listeners, ui };
}

function withDoc(doc, fn) {
	const previous = globalThis.document;
	globalThis.document = doc;
	return Promise.resolve(fn()).finally(() => {
		globalThis.document = previous;
	});
}

test("no goal: the line is hidden and a get is issued", async () => {
	await withDoc({ createElement: make }, async () => {
		const { ui, calls } = harness(null);
		await settle();
		expect(ui.line.className).toBe(GOAL_LINE);
		expect(ui.line.hidden).toBe(true);
		expect(ui.label.textContent).toBe("");
		expect(calls[0]).toEqual({ name: "session.goal", args: { id: "s1", op: "get" } });
		expect(ui.input.className).toBe(GOAL_EDIT);
	});
});

test("Edit prefills, Enter saves, Escape cancels, Clear hides", async () => {
	await withDoc({ createElement: make }, async () => {
		const { ui, calls, form, ta } = harness("ship it");
		await settle();
		expect(ui.line.hidden).toBe(false);
		expect(ui.label.textContent).toBe("Goal · ship it");
		expect(form.children[0]).toBe(ui.line); // above the textarea
		expect(form.children[1]).toBe(ta);

		ui.edit.fire("click");
		expect(ui.input.hidden).toBe(false);
		expect(ui.input.value).toBe("ship it");
		expect(ui.input.focused).toBe(true);
		ui.input.value = "new goal";
		ui.input.fire("keydown", { key: "Enter" });
		await settle();
		expect(calls.at(-1)).toEqual({
			name: "session.goal",
			args: { id: "s1", op: "set", text: "new goal" },
		});
		expect(ui.label.textContent).toBe("Goal · new goal");

		ui.edit.fire("click");
		ui.input.value = "discard me";
		ui.input.fire("keydown", { key: "Escape" });
		expect(ui.label.textContent).toBe("Goal · new goal");
		expect(ui.input.hidden).toBe(true);
		expect(calls.at(-1)?.args.op).toBe("set"); // Escape issued no write

		ui.clear.fire("click");
		await settle();
		expect(calls.at(-1)?.args.op).toBe("clear");
		expect(ui.line.hidden).toBe(true);
	});
});

test("an IME-composing Enter does not save a partial goal", async () => {
	await withDoc({ createElement: make }, async () => {
		const { ui, calls } = harness("draft");
		await settle();
		ui.edit.fire("click");
		ui.input.value = "half";
		ui.input.fire("keydown", { key: "Enter", isComposing: true });
		expect(calls.some((call) => call.args.op === "set")).toBe(false);
		ui.input.fire("keydown", { key: "Enter", keyCode: 229 });
		expect(calls.some((call) => call.args.op === "set")).toBe(false);
	});
});

test("the stylesheet is linked once into the document head", async () => {
	const head = make("head");
	const document = {
		head,
		createElement: make,
		getElementById(id) {
			return head.children.find((node) => node.id === id) ?? null;
		},
	};
	await withDoc(document, async () => {
		harness(null);
		harness(null);
		const links = head.children.filter((node) => node.id === "goal-line-styles");
		expect(links.length).toBe(1);
		expect(links[0].href).toBe("/ui/goal-line.css");
	});
});
