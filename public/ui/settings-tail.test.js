// The scroll port must leave the last card enough room to park under the sticky
// band. The clearance is measured from the live card, never named by section.

import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountIndex } from "./settings-index.js";
import { reserveTail } from "./settings-tail.js";

const GRID = 4;

function harness(lastLabel = "About") {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const frames = [];
	const listeners = {};
	const container = make("div");
	container.className = "settings-root";
	container.clientHeight = 1000;
	container.scrollTop = 0;
	container.style = {};
	globalThis.document = {
		createElement: (tag) => make(tag),
		documentElement: make("html"),
		activeElement: null,
		getElementById: () => null,
	};
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
		removeEventListener() {},
		requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
		cancelAnimationFrame() {},
	};
	const section = (id, label) => {
		const root = make("section");
		root.id = id;
		const head = make("label");
		head.className = "field-label";
		head.textContent = label;
		root.append(head);
		return root;
	};
	const form = make("form");
	form.className = "settings";
	const last = section("section-last", lastLabel);
	form.append(section("section-first", "Provider"), last);
	form.parentElement = container;
	container.append(form);
	mountIndex(form);
	return {
		container,
		last,
		settle() { while (frames.length) frames.shift()(); },
		resize() { for (const fn of listeners.resize || []) fn(); },
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

const bottom = (node) => Number.parseFloat(String(node.style.paddingBottom || "0"));

test("the last card parks flush: bottom clearance is viewport minus its height", () => {
	const h = harness();
	try {
		h.last.offsetHeight = 600;
		h.settle();
		expect(bottom(h.container)).toBeGreaterThanOrEqual(
			h.container.clientHeight - h.last.offsetHeight,
		);
	} finally {
		h.restore();
	}
});

test("clearance is recomputed, and holds for whatever card is last", () => {
	const h = harness("Extensions");
	try {
		h.last.offsetHeight = 600;
		h.settle();
		const before = bottom(h.container);
		expect(before).toBeGreaterThanOrEqual(400);
		h.last.offsetHeight = 300;
		h.resize();
		h.settle();
		expect(bottom(h.container)).toBeGreaterThan(before);
		expect(bottom(h.container)).toBeGreaterThanOrEqual(700);
	} finally {
		h.restore();
	}
});

test("clearance lands on the layout grid, rounded up for every measured pair", () => {
	for (const [viewport, cardHeight] of [
		[1000, 768], // divides evenly
		[1000, 770], // 230 → 232
		[999, 770], // 229 → 232
		[801, 402], // 399 → 400
		[1001, 997], // 4 → 4
		[700, 770], // no clearance
	]) {
		const container = { clientHeight: viewport, style: {} };
		reserveTail(container, { offsetHeight: cardHeight });
		const clearance = bottom(container);
		expect(clearance % GRID).toBe(0);
		expect(clearance).toBeGreaterThanOrEqual(Math.max(0, viewport - cardHeight));
	}
});
