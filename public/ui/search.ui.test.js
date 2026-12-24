import { expect, test } from "bun:test";
import { mount } from "./search.js";

function make(kind, value = "") {
	const nodeType = kind === "text" ? 3 : kind === "frag" ? 11 : 1;
	const n = {
		nodeType,
		tagName: kind.toUpperCase(),
		nodeValue: value,
		childNodes: [],
		children: [],
		parentNode: null,
		hidden: false,
		dataset: {},
		style: {},
		attrs: {},
		listeners: {},
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		},
		fire(type, extra = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...extra });
		},
		appendChild(child) {
			child.parentNode = this;
			this.childNodes.push(child);
			if (child.nodeType === 1) this.children.push(child);
			return child;
		},
		append(...items) {
			for (const item of items) this.appendChild(item);
		},
		replaceChild(fresh, old) {
			const i = this.childNodes.indexOf(old);
			if (i < 0) return old;
			const incoming = fresh.nodeType === 11 ? [...fresh.childNodes] : [fresh];
			this.childNodes.splice(i, 1, ...incoming);
			for (const child of incoming) child.parentNode = this;
			this.children = this.childNodes.filter((c) => c.nodeType === 1);
			old.parentNode = null;
			return old;
		},
		setAttribute(key, value) {
			this.attrs[key] = value;
		},
		getAttribute(key) {
			return this.attrs[key];
		},
		focus() {
			this.focused = true;
		},
		select() {},
		getBoundingClientRect: () => ({ top: 20, left: 0, height: 12, width: 80 }),
		scrollIntoView() {
			this.scrolled = true;
		},
		normalize() {},
	};
	Object.defineProperty(n, "textContent", {
		get: () => (nodeType === 3 ? n.nodeValue : n.childNodes.map((c) => c.textContent).join("")),
		set(text) {
			const value = String(text);
			if (nodeType === 3) {
				n.nodeValue = value;
				return;
			}
			const child = make("text", value);
			child.parentNode = n;
			n.childNodes = [child];
			n.children = [];
		},
	});
	return n;
}

function harness() {
	const previous = globalThis.document;
	const view = make("div");
	view.scrollTop = 0;
	const ids = { transcript: view };
	globalThis.document = {
		getElementById: (id) => ids[id] ?? null,
		createElement: (tag) => make(tag),
		createTextNode: (value) => make("text", value),
		createDocumentFragment: () => make("frag"),
	};
	const subs = new Set();
	const ctx = { subscribe(fn) { subs.add(fn); return () => subs.delete(fn); } };
	const bar = make("div");
	return {
		view,
		bar,
		ctx,
		restore: () => { globalThis.document = previous; },
		emit: (keys) => { for (const fn of subs) fn(keys); },
	};
}

test("find counts literal hits and leaves the transcript item in place", () => {
	const h = harness();
	try {
		const search = mount(h.bar, h.ctx);
		const item = make("section");
		item.appendChild(make("text", "Alpha (beta) Gamma"));
		h.view.appendChild(item);
		search.open();
		const [input, count] = h.bar.children;
		expect(h.bar.hidden).toBe(false);
		expect(input.focused).toBe(true);
		input.value = "(";
		input.fire("input");
		expect(count.textContent).toBe("1 of 1");
		expect(h.view.children[0]).toBe(item);
		expect(item.children.some((child) => child.tagName === "MARK")).toBe(true);
		item.childNodes[1].textContent = "(beta) Gamma (delta)";
		h.emit(["items"]);
		expect(count.textContent).toBe("1 of 2");
		expect(h.view.children[0]).toBe(item);
		search.close();
		expect(h.bar.hidden).toBe(true);
		expect(input.value).toBe("");
	} finally {
		h.restore();
	}
});

test("Enter and Shift+Enter cycle, Escape closes", () => {
	const h = harness();
	try {
		const search = mount(h.bar, h.ctx);
		const item = make("section");
		item.appendChild(make("text", "a a a"));
		h.view.appendChild(item);
		search.open();
		const [input, count] = h.bar.children;
		input.value = "a";
		input.fire("input");
		expect(count.textContent).toBe("1 of 3");
		input.fire("keydown", { key: "Enter" });
		expect(count.textContent).toBe("2 of 3");
		input.fire("keydown", { key: "Enter", shiftKey: true });
		expect(count.textContent).toBe("1 of 3");
		input.fire("keydown", { key: "Escape" });
		expect(h.bar.hidden).toBe(true);
		expect(search.query()).toBe("");
	} finally {
		h.restore();
	}
});

test("a miss and an empty transcript get their own sentences", () => {
	const h = harness();
	try {
		const search = mount(h.bar, h.ctx);
		const item = make("section");
		item.appendChild(make("text", "hello"));
		h.view.appendChild(item);
		search.open();
		const [input, count] = h.bar.children;
		input.value = "zzz";
		input.fire("input");
		expect(count.textContent).toBe("No matches. Try a different term.");
		h.view.childNodes = [];
		input.fire("input");
		expect(count.textContent).toBe("No messages to search. Open a session first.");
	} finally {
		h.restore();
	}
});
