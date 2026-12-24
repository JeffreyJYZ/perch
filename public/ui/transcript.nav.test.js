// Message navigation and the selection quote. No app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { all, make } from "./test-dom.js";
import { CONTEXT, FLASH_MS, move } from "./transcript-nav.js";
import { mountSelection } from "./transcript-selection.js";

function items(offsets, scrollTop) {
	const root = make("div");
	root.scrollTop = scrollTop;
	const nodes = offsets.map((top) => {
		const node = make("div");
		node.className = "tr-item";
		node.offsetTop = top;
		root.appendChild(node);
		return node;
	});
	return { root, nodes };
}

test("up from the tail lands on the previous item's offset minus 16 and flashes it", () => {
	const { root, nodes } = items([0, 300, 620], 1000);
	expect(move(root, -1)).toBe(nodes[1]);
	expect(root.scrollTop).toBe(300 - CONTEXT);
	expect(nodes[1].classList.contains("is-flash")).toBe(true);
	expect(nodes[2].classList.contains("is-flash")).toBe(false);
	expect(FLASH_MS).toBe(1500);
});

test("a second up at the first item leaves scrollTop untouched; down returns", () => {
	const { root, nodes } = items([0, 300, 620], 1000);
	move(root, -1); // tail -> middle
	move(root, -1); // middle -> first
	expect(root.scrollTop).toBe(0);
	const before = root.scrollTop;
	expect(move(root, -1)).toBeNull();
	expect(root.scrollTop).toBe(before);
	expect(move(root, 1)).toBe(nodes[1]);
	expect(root.scrollTop).toBe(300 - CONTEXT);
});

test("a real HTMLCollection-shaped children (no filter method) still steps", () => {
	const { root, nodes } = items([0, 300, 620], 0);
	const kids = root.children;
	root.children = {
		length: kids.length,
		[Symbol.iterator]: function* () { yield* kids; },
	};
	expect(move(root, 1)).toBe(nodes[1]);
	expect(root.scrollTop).toBe(300 - CONTEXT);
});

test("down at the last item does nothing and never wraps", () => {
	const { root, nodes } = items([0, 300], 300);
	expect(move(root, 1)).toBeNull();
	expect(root.scrollTop).toBe(300);
	expect(nodes[0].classList.contains("is-flash")).toBe(false);
	expect(nodes[1].classList.contains("is-flash")).toBe(false);
});

function selection(body, text, rect = { top: 100, bottom: 120, left: 50 }) {
	return {
		isCollapsed: false,
		anchorNode: body,
		toString: () => text,
		getRangeAt: () => ({ getBoundingClientRect: () => rect }),
	};
}

function quoteHarness() {
	const saved = globalThis.document;
	const listeners = {};
	const area = make("textarea");
	const doc = {
		createElement: make,
		addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
		getElementById: (id) => (id === "prompt" ? area : null),
	};
	globalThis.document = doc; // quoteIntoComposer reads the shared document
	const root = make("div");
	const body = make("div");
	body.className = "tr-body";
	body.textContent = "line one\nline two";
	root.appendChild(body);
	const view = mountSelection(root, {}, doc);
	return {
		root,
		body,
		area,
		view,
		fire(type, event) { for (const fn of listeners[type] ?? []) fn(event); },
		restore() { globalThis.document = saved; },
	};
}

test("a selection draws one button above the range; clicking quotes and focuses the composer", () => {
	const h = quoteHarness();
	try {
		h.view.show(selection(h.body, "line one\nline two"));
		const button = h.view.button();
		expect(all(h.root, "tr-quote-selection")).toHaveLength(1);
		expect(button.textContent).toBe("Quote selection");
		expect(button.style.top).toBe("92px"); // 8px above the range
		expect(button.style.left).toBe("50px");
		button.click();
		expect(h.area.value).toBe("> line one\n> line two");
		expect(h.area.focused).toBe(true);
		expect(h.view.button()).toBeNull();
	} finally {
		h.restore();
	}
});

test("Escape and a click elsewhere dismiss the button; a collapsed selection draws none", () => {
	const h = quoteHarness();
	try {
		h.view.show(selection(h.body, "some words"));
		expect(h.view.button()).not.toBeNull();
		h.fire("pointerdown", { target: make("div") });
		expect(h.view.button()).toBeNull();
		h.view.show(selection(h.body, "some words"));
		h.fire("keydown", { key: "Escape" });
		expect(h.view.button()).toBeNull();
		h.view.show({ isCollapsed: true, anchorNode: h.body, toString: () => "some words" });
		expect(h.view.button()).toBeNull();
	} finally {
		h.restore();
	}
});

test("a selection outside a transcript body draws nothing", () => {
	const h = quoteHarness();
	try {
		const outside = make("div");
		outside.className = "tr-body";
		h.view.show(selection(outside, "not in this transcript"));
		expect(h.view.button()).toBeNull();
	} finally {
		h.restore();
	}
});
