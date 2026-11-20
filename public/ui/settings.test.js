import { expect, test } from "bun:test";
import { mount } from "./settings.js";

function make(kind, value = "") {
	const n = {
		nodeType: kind === "text" ? 3 : 1,
		tagName: kind.toUpperCase(),
		nodeValue: value,
		childNodes: [],
		children: [],
		parentNode: null,
		hidden: false,
		dataset: {},
		style: { setProperty() {} },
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
			if (this.tagName === "SELECT" && this.value === undefined && child.value !== undefined) {
				this.value = child.value;
			}
			return child;
		},
		append(...items) {
			for (const item of items) this.appendChild(item);
		},
		replaceChildren(...items) {
			this.childNodes = [];
			this.children = [];
			this.append(...items);
		},
		setAttribute(key, value) {
			this.attrs[key] = value;
		},
		getAttribute(key) {
			return this.attrs[key];
		},
	};
	Object.defineProperty(n, "textContent", {
		get: () => (n.nodeType === 3 ? n.nodeValue : n.childNodes.map((c) => c.textContent).join("")),
		set(text) {
			n.childNodes = [];
			n.children = [];
			n.appendChild(make("text", String(text)));
		},
	});
	return n;
}

function harness() {
	const previous = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	globalThis.document = {
		documentElement,
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const state = {
		settings: {
			baseUrl: "https://x.test/v1",
			model: "provider/model",
			theme: "dark",
			keyStored: false,
			mcpServers: [],
		},
	};
	const calls = [];
	const ctx = {
		state,
		subscribe() {},
		command: (name, payload) => {
			calls.push([name, payload]);
			return undefined;
		},
	};
	return {
		root,
		calls,
		ctx,
		restore: () => {
			globalThis.document = previous;
		},
	};
}

function find(node, aria) {
	if (node.attrs?.["aria-label"] === aria) return node;
	for (const child of node.childNodes ?? []) {
		const hit = find(child, aria);
		if (hit) return hit;
	}
	return null;
}

function findClass(node, name) {
	if (typeof node.className === "string" && node.className.split(" ").includes(name)) return node;
	for (const child of node.childNodes ?? []) {
		const hit = findClass(child, name);
		if (hit) return hit;
	}
	return null;
}

test("font field shows the store's clamp line and never blocks the save", () => {
	const h = harness();
	try {
		mount(h.root, h.ctx);
		const font = find(h.root, "Font size (10–20)");
		expect(font).not.toBeNull();
		expect(font.type).toBe("number");
		expect(font.min).toBe("10");
		expect(font.max).toBe("20");
		font.value = "24";
		h.root.children[0].fire("submit");
		expect(h.calls[0]?.[0]).toBe("settings.save");
		expect(h.calls[0]?.[1].fontSize).toBe("24");
		const hint = font.parentNode.children.find((c) => c.className === "field-hint");
		expect(hint.textContent).toBe("Font size 24 outside 10–20; drawn at 20.");
	} finally {
		h.restore();
	}
});

test("the server toggle rides every settings.save", () => {
	const h = harness();
	try {
		mount(h.root, h.ctx);
		const toggle = find(h.root, "Loopback server");
		expect(toggle.checked).toBe(false);
		toggle.checked = true;
		h.root.children[0].fire("submit");
		expect(h.calls[0]?.[1].server).toBe(true);
	} finally {
		h.restore();
	}
});

test("chord edits ride the same settings.save as every other field", () => {
	const h = harness();
	try {
		mount(h.root, h.ctx);
		const search = find(h.root, "Keybind for search");
		expect(search).not.toBeNull();
		search.value = "mod+j";
		h.root.children[0].fire("submit");
		expect(h.calls[0]?.[0]).toBe("settings.save");
		expect(h.calls[0]?.[1].keybinds.search).toBe("mod+j");
	} finally {
		h.restore();
	}
});

test("MCP refusals name the field and every change goes through settings.save", () => {
	const h = harness();
	try {
		mount(h.root, h.ctx);
		const add = find(h.root, "Add MCP server");
		const name = find(h.root, "MCP server name");
		const target = find(h.root, "MCP command");
		const note = findClass(h.root, "mcp-pane").children[2];
		name.value = "";
		target.value = "x";
		add.fire("click");
		expect(note.textContent).toBe('MCP server "name": enter a name.');
		expect(h.calls).toHaveLength(0);
		name.value = "alpha";
		target.value = "";
		add.fire("click");
		expect(note.textContent).toBe('MCP server "command": a Local server needs a command.');
		target.value = "npx alpha";
		add.fire("click");
		expect(h.calls[0]?.[1].mcpServers).toEqual([
			{ name: "alpha", transport: "stdio", command: "npx alpha" },
		]);
		name.value = "alpha";
		target.value = "npx beta";
		add.fire("click");
		expect(note.textContent).toBe('MCP server "name": duplicate name "alpha".');
		find(h.root, "Enable or disable alpha").fire("click");
		expect(h.calls.at(-1)?.[1].mcpServers[0].enabled).toBe(false);
		const remove = find(h.root, "Remove alpha");
		remove.fire("click");
		expect(remove.textContent).toBe("Press again to remove");
		expect(h.calls).toHaveLength(2);
		remove.fire("click");
		expect(h.calls.at(-1)?.[1].mcpServers).toEqual([]);
	} finally {
		h.restore();
	}
});
