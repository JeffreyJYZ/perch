// Composer snippets: pure caret maths plus the picker's round trip and keys.
// Fake DOM with native-dialog methods; no app launch, no network, no bridge.
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { insertAtCaret, mount } from "./snippets.js";

const CSS = readFileSync(new URL("./snippets.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

function make(tag) {
	return {
		tagName: tag,
		id: "",
		className: "",
		children: [],
		listeners: {},
		value: "",
		title: "",
		hidden: false,
		open: false,
		focused: false,
		selectionStart: 0,
		selectionEnd: 0,
		parentNode: null,
		setAttribute(key, value) { this[key] = value; },
		append(...kids) { for (const kid of kids) { kid.parentNode = this; this.children.push(kid); } },
		replaceChildren(...kids) { this.children = []; this.append(...kids); },
		insertBefore(node, ref) {
			const kids = this.children;
			const at = kids.indexOf(ref);
			kids.splice(at < 0 ? kids.length : at, 0, node);
			node.parentNode = this;
		},
		addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
		click() { this.fire("click"); },
		focus() { this.focused = true; },
		showModal() { this.open = true; },
		close() { this.open = false; this.fire("close"); },
		setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
		dispatchEvent(ev) { this.fire(ev.type, ev); },
	};
}

function find(node, cls) {
	if ((node.className || "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children ?? []) {
		const hit = find(kid, cls);
		if (hit) return hit;
	}
	return null;
}

function harness(snippets = [], activeId = "s1") {
	const root = make("div");
	const foot = make("div");
	const attach = make("button");
	attach.id = "attach";
	attach.className = "composer-attach";
	const hint = make("span");
	hint.id = "hint";
	foot.append(attach, hint);
	const ta = make("textarea");
	ta.id = "prompt";
	const note = make("p");
	note.id = "composer-note";
	root.append(foot, ta, note);
	const calls = [];
	const ctx = {
		invoke(name, args) {
			calls.push({ name, args });
			return Promise.resolve({ ok: true, snippets });
		},
		subscribe() {},
		state: { activeId, get: (key) => (key === "activeId" ? activeId : undefined) },
	};
	return { root, ta, note, calls, picker: mount(root, ctx, ta) };
}

afterEach(() => {
	globalThis.document = undefined;
});

test("insertAtCaret keeps the draft and splices only at the selection", () => {
	expect(insertAtCaret("hello world", 6, 6, "SNIP", false)).toEqual({
		value: "hello SNIPworld",
		caret: 10,
	});
	expect(insertAtCaret("a[b]c", 1, 4, "X", false)).toEqual({ value: "aXc", caret: 2 });
	expect(insertAtCaret("abc", 99, 99, "Z", false)).toEqual({ value: "abcZ", caret: 4 });
	expect(insertAtCaret("draft to lose", 3, 5, "NEW", true)).toEqual({ value: "NEW", caret: 3 });
});

test("list then pick inserts at the caret and never sends a turn", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const snippets = [{ name: "ping", text: "PING" }, { name: "next", text: "NEXT" }];
	const { ta, calls, picker } = harness(snippets);
	await picker.open();
	expect(calls[0].name).toBe("snippets.list");
	expect(picker.rows()).toHaveLength(2);
	ta.value = "hello world";
	ta.setSelectionRange(6, 6);
	picker.rows()[0].fire("click");
	expect(ta.value).toBe("hello PINGworld");
	expect(ta.selectionStart).toBe(10);
	expect(calls.map((c) => c.name)).not.toContain("prompt.send");
	expect(calls.map((c) => c.name)).not.toContain("command.run");
});

test("Shift+click replaces the draft; Enter inserts; Escape leaves it untouched", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const { ta, picker } = harness([{ name: "one", text: "ONE" }, { name: "two", text: "TWO" }]);
	await picker.open();
	ta.value = "everything before";
	picker.rows()[1].fire("click", { shiftKey: true });
	expect(ta.value).toBe("TWO");
	ta.value = "keep this ";
	ta.setSelectionRange(10, 10);
	picker.rows()[0].fire("keydown", { key: "Enter" });
	expect(ta.value).toBe("keep this ONE");
	ta.value = "do not touch me";
	await picker.open();
	picker.dialog.fire("keydown", { key: "Escape" });
	expect(ta.value).toBe("do not touch me");
	expect(picker.dialog.open).toBe(false);
	expect(ta.focused).toBe(true);
});

test("Save draft as snippet names it, keeps the draft and redraws the list", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const { ta, note, calls, picker } = harness([{ name: "old", text: "OLD" }]);
	await picker.open();
	ta.value = "a draft worth keeping";
	picker.beginSave();
	const name = find(picker.dialog, "snippets-name");
	name.value = "new";
	await picker.confirmSave();
	const save = calls.find((c) => c.name === "snippets.save");
	expect(save.args).toEqual({ name: "new", text: "a draft worth keeping" });
	expect(ta.value).toBe("a draft worth keeping");
	expect(note.textContent).toContain("saved");
	expect(picker.items()).toEqual([{ name: "old", text: "OLD" }]);
});

test("Close sits beside Save draft in the footer and closes without touching the draft", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const { root, ta, picker } = harness([{ name: "one", text: "ONE" }]);
	await picker.open();
	const close = find(picker.dialog, "snippets-close");
	expect(find(picker.dialog, "snippets-footer").children).toEqual([find(root, "snippets-save"), close]);
	expect(close.textContent).toBe("Close");
	ta.value = "keep me";
	close.fire("click");
	expect(picker.dialog.open).toBe(false);
	expect(ta.value).toBe("keep me");
	expect(ta.focused).toBe(true);
});

test("the dialog is 480px with 24px padding, 34px rows and a 13px empty state", () => {
	const dialog = rule("dialog.snippets-dialog");
	expect(dialog).toContain("width: min(480px, calc(100vw - 48px))");
	expect(dialog).toContain("padding: calc(24px * var(--scale))");
	expect(rule(".snippets-row")).toContain("min-block-size: calc(34px * var(--scale))");
	const empty = rule(".snippets-empty");
	expect(empty).toContain("font-size: calc(13px * var(--scale))");
	expect(empty).toContain("line-height: normal");
	expect(rule(".snippets-footer")).toContain("justify-content: space-between");
	expect(rule(".snippets-close")).toContain("min-block-size: calc(30px * var(--scale))");
});

test("empty list is explicit and no session disables the action", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const empty = harness([]);
	await empty.picker.open();
	expect(find(empty.root, "snippets-empty").textContent).toContain("No snippets yet");
	expect(empty.picker.rows()).toHaveLength(0);
	const off = harness([{ name: "x", text: "X" }], null);
	expect(off.picker.button.disabled).toBe(true);
	await off.picker.open();
	expect(off.calls).toHaveLength(0);
});
