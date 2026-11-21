// Quote comment step: the quote lands first, then a native popover appends an
// optional comment. Enter submits, Shift+Enter stays a newline, Escape cancels
// to the quote alone, and focus plus caret return to #prompt. No turn starts.
import { expect, test } from "bun:test";
import { all, make as raw } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

function make(tag) {
	const node = raw(tag);
	node.showPopover = (opts) => { node.popoverOpen = true; node.hidden = false; node.shownWith = opts; };
	node.hidePopover = () => { node.popoverOpen = false; node.hidden = true; };
	node.setSelectionRange = (start, end) => { node.selectionStart = start; node.selectionEnd = end; };
	node.getBoundingClientRect = () => ({ top: 120, left: 40, bottom: 140, right: 200 });
	node.requestSubmit = () => node.fire("submit");
	return node;
}

function harness() {
	const savedDocument = globalThis.document;
	const composer = make("textarea");
	composer.id = "prompt";
	const body = make("body");
	const sent = [];
	const doc = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
		head: make("head"),
		body,
		execCommand() { return true; },
		getElementById(id) {
			if (id === "prompt") return composer;
			for (const p of all(body, "tr-quote-comment")) {
				for (const kid of p.children) if (kid.id === id) return kid;
			}
			return null;
		},
	};
	globalThis.document = doc;
	const ctx = {
		subs: new Set(),
		subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
		emit(keys) { for (const fn of Array.from(this.subs)) fn(keys); },
		invoke: async (name, args) => { sent.push([name, args]); return undefined; },
		command: async (name, args) => { sent.push([name, args]); },
	};
	const state = mountState({}, ctx);
	state.patch({ items: [{ kind: "user", text: "first\nsecond" }] });
	const root = make("div");
	mountTranscript(root, ctx);
	const parts = () => {
		const panel = all(body, "tr-quote-comment")[0];
		return {
			panel,
			label: panel.children.find((n) => n.tagName === "label"),
			field: panel.children.find((n) => n.tagName === "textarea"),
			submit: panel.children.find((n) => n.type === "submit"),
			cancel: panel.children.find((n) => n.className.includes("tr-quote-cancel")),
		};
	};
	return {
		composer, body, sent, parts,
		quote: () => all(root, "tr-action")[1],
		restore() { globalThis.document = savedDocument; },
	};
}

test("the quote lands first, then a native labelled popover opens above the button", () => {
	const h = harness();
	try {
		expect(h.composer.value).toBe("");
		h.quote().click();
		expect(h.composer.value).toBe("> first\n> second");
		const { panel, label, field, submit, cancel } = h.parts();
		expect(panel.tagName).toBe("form");
		expect(panel.getAttribute("popover")).toBe("auto");
		expect(panel.shownWith?.source).toBe(h.quote());
		expect(label.getAttribute("for")).toBe(field.id);
		expect(field.getAttribute("aria-label")).toBe(label.textContent);
		expect(submit.type).toBe("submit");
		expect(cancel.type).toBe("button");
		expect(panel.style.top).toBe("112px"); // fallback puts it above the button
		expect(h.sent).toEqual([]);
	} finally { h.restore(); }
});

test("Enter appends the comment after a blank line and returns the caret to the end", () => {
	const h = harness();
	try {
		h.quote().click();
		h.parts().field.value = "because";
		h.parts().field.fire("keydown", { key: "Enter" });
		expect(h.composer.value).toBe("> first\n> second\n\nbecause");
		expect(h.composer.focused).toBe(true);
		expect(h.composer.selectionStart).toBe(h.composer.value.length);
		expect(h.composer.selectionEnd).toBe(h.composer.value.length);
		expect(h.parts().panel.popoverOpen).toBe(false);
		expect(h.sent).toEqual([]);
	} finally { h.restore(); }
});

test("Escape cancels to the quote alone and restores focus to #prompt", () => {
	const h = harness();
	try {
		h.quote().click();
		h.parts().field.value = "discard me";
		h.parts().field.fire("keydown", { key: "Escape" });
		expect(h.composer.value).toBe("> first\n> second");
		expect(h.composer.focused).toBe(true);
		expect(h.composer.selectionStart).toBe(h.composer.value.length);
		expect(h.parts().panel.popoverOpen).toBe(false);
		expect(h.sent).toEqual([]);
	} finally { h.restore(); }
});

test("cancel and an empty comment each insert the quote with no comment", () => {
	for (const act of ["cancel", "empty"]) {
		const h = harness();
		try {
			h.quote().click();
			const { field, cancel } = h.parts();
			field.value = act === "cancel" ? "discard me" : "";
			if (act === "cancel") cancel.click();
			else field.fire("keydown", { key: "Enter" });
			expect(h.composer.value).toBe("> first\n> second");
			expect(h.composer.focused).toBe(true);
			expect(h.parts().panel.popoverOpen).toBe(false);
			expect(h.sent).toEqual([]);
		} finally { h.restore(); }
	}
});

test("Shift+Enter and an IME-confirming Enter keep the comment open", () => {
	const h = harness();
	try {
		h.quote().click();
		const { field } = h.parts();
		field.value = "line";
		field.fire("keydown", { key: "Enter", shiftKey: true });
		field.fire("keydown", { key: "Enter", isComposing: true });
		field.fire("keydown", { key: "Enter", keyCode: 229 });
		expect(h.composer.value).toBe("> first\n> second");
		expect(h.parts().panel.popoverOpen).toBe(true);
		expect(h.sent).toEqual([]);
	} finally { h.restore(); }
});
