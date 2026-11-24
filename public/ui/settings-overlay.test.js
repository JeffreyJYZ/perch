// Wave 99 — settings keyboard contract. Every assertion drives a real key or
// focus event through the fake document; no cursor, no synthesized page calls.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountSettingsOverlay, focusTarget } from "./settings-overlay.js";

function harness() {
	const saved = globalThis.document;
	const doc = {
		listeners: {},
		activeElement: null,
		createElement: make,
		addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
		fire(type, event) { for (const fn of this.listeners[type] || []) fn(event); },
	};
	globalThis.document = doc;
	const panel = make("section");
	panel.id = "settings";
	panel.hidden = true;
	const close = make("button");
	close.id = "settings-close";
	const field = make("input");
	panel.append(close, field);
	panel.querySelector = (selector) => (selector === "#settings-close" ? close : null);
	panel.contains = (node) => node === panel || node === close || node === field;
	const opener = make("textarea");
	opener.id = "prompt";
	for (const node of [close, field, opener]) {
		node.focus = () => { doc.activeElement = node; };
		if (node !== opener) {
			const own = node.fire.bind(node);
			node.fire = (type, event) => { own(type, event); panel.fire(type, event); };
		}
	}
	doc.activeElement = opener;
	const overlay = mountSettingsOverlay(panel);
	return {
		doc, panel, close, field, opener, overlay,
		restore() { globalThis.document = saved; },
	};
}

test("opening moves focus into the overlay, not the composer", () => {
	const h = harness();
	try {
		expect(h.doc.activeElement).toBe(h.opener);
		h.overlay.open();
		expect(h.panel.hidden).toBe(false);
		expect(h.doc.activeElement).toBe(h.close);
	} finally {
		h.restore();
	}
});

test("a real Escape keydown closes the overlay and returns focus to the opener", () => {
	const h = harness();
	try {
		h.overlay.open();
		let prevented = false;
		h.close.fire("keydown", { key: "Escape", preventDefault() { prevented = true; } });
		expect(prevented).toBe(true);
		expect(h.panel.hidden).toBe(true);
		expect(h.doc.activeElement).toBe(h.opener);
	} finally {
		h.restore();
	}
});

test("focus cannot walk out of an open overlay", () => {
	const h = harness();
	try {
		h.overlay.open();
		expect(focusTarget(h.panel)).toBe(h.close);
		// A Tab default that lands outside is pulled back to the first control.
		h.field.fire("keydown", { key: "Tab" });
		h.doc.fire("focusin", { target: h.opener });
		expect(h.doc.activeElement).toBe(h.close);
		// A focus move inside is left alone; the browser sets focus first.
		h.doc.activeElement = h.field;
		h.doc.fire("focusin", { target: h.field });
		expect(h.doc.activeElement).toBe(h.field);
	} finally {
		h.restore();
	}
});

test("closing twice and reopening keeps one opener and a clean panel", () => {
	const h = harness();
	try {
		h.overlay.open();
		h.overlay.close();
		h.overlay.close();
		expect(h.panel.hidden).toBe(true);
		h.overlay.open();
		expect(h.panel.hidden).toBe(false);
		expect(h.doc.activeElement).toBe(h.close);
		h.close.fire("keydown", { key: "Escape", preventDefault() {} });
		expect(h.doc.activeElement).toBe(h.opener);
	} finally {
		h.restore();
	}
});
