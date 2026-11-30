// Measuring harness for the capture seam. `PERCH_SCREEN=about|appearance` parks
// `settings.open` with a section; commands.js opens the overlay then sets
// settingsSection, which settings.js turns into index.select. This fake scroll
// port clamps scrollIntoView at scrollHeight - clientHeight, so a short tail
// range reproduces the frame exactly instead of assuming it.

import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";
import { screenActions } from "../../src/screens.ts";

const BAND = 44; // bottom edge of the sticky head read from the committed frame
const VIEW = 1000;
const CONTENT = 5000;
const HEIGHTS = { "section-appearance": 420, "section-about": 770 };
const OFFSETS = { "section-appearance": 3000, "section-about": 4200 };

function find(root, id) {
	if (root.id === id) return root;
	for (const kid of root.children ?? []) {
		const hit = find(kid, id);
		if (hit) return hit;
	}
	return null;
}

function harness(screen) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const frames = [];
	const listeners = new Set();
	const node = (tag) => {
		const n = make(tag);
		Object.defineProperty(n, "parentElement", { get: () => n.parent });
		return n;
	};
	const root = node("div");
	root.className = "settings-root";
	root.hidden = true; // app boots with the overlay hidden
	root.scrollTop = 0;
	Object.defineProperty(root, "clientHeight", { get: () => (root.hidden ? 0 : VIEW) });
	Object.defineProperty(root, "scrollHeight", {
		get: () => CONTENT + Number.parseFloat(String(root.style.paddingBottom || "0")),
	});
	root.getBoundingClientRect = () => ({ top: 0, bottom: VIEW });
	globalThis.document = {
		createElement: node,
		activeElement: null,
		getElementById(id) { return find(root, id); },
		documentElement: Object.assign(node("html"), { style: { setProperty() {} } }),
	};
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener() {},
		removeEventListener() {},
		requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
		cancelAnimationFrame() {},
	};
	const state = {
		settings: { baseUrl: "https://x.test/v1", model: "m", theme: "dark", keyStored: false },
		settingsSection: "",
		get(key) { return this[key]; },
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(listeners)) fn([key]);
		},
	};
	const ctx = {
		state,
		subscribe(fn) { listeners.add(fn); },
		command() { return Promise.resolve(); },
		invoke() { return Promise.resolve(); },
	};
	mount(root, ctx);

	const action = screenActions(screen, "/tmp/capture-worktree")[0];
	expect(action?.action).toBe("settings.open");
	const id = `section-${action.args.section}`;
	// Every card has a measured height in the real pane, including the last one.
	for (const [cardId, height] of Object.entries(HEIGHTS)) {
		const cardNode = find(root, cardId);
		expect(cardNode).toBeDefined();
		Object.defineProperty(cardNode, "offsetHeight", { get: () => height });
		cardNode.getBoundingClientRect = () => ({
			top: OFFSETS[cardId] - root.scrollTop,
			height,
		});
		cardNode.scrollIntoView = ({ block }) => {
			if (block !== "start") return;
			const max = root.scrollHeight - root.clientHeight;
			root.scrollTop = Math.max(0, Math.min(OFFSETS[cardId] - BAND, max));
		};
	}
	const card = find(root, id);

	const measure = () => ({
		scrollTop: root.scrollTop,
		scrollHeight: root.scrollHeight,
		clientHeight: root.clientHeight,
		cardTop: card.getBoundingClientRect().top,
		bandBottom: BAND,
		paddingBottom: Number.parseFloat(String(root.style.paddingBottom || "0")),
	});
	// commands.js: controls.settings.open(), then state.set("settingsSection", ...).
	root.hidden = false;
	ctx.state.set("settingsSection", action.args.section);
	const navigation = measure(); // before any rAF can add the clearance
	while (frames.length) frames.shift()();
	expect(ctx.state.settingsSection).toBe("");

	return {
		id,
		navigation,
		settled: measure(),
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

for (const screen of ["about", "appearance"]) {
	test(`${screen} parks its card at the band after the seam settles`, () => {
		const h = harness(screen);
		try {
			const numbers = h.settled;
			const clearance = VIEW - HEIGHTS["section-about"];
			console.log(`settings-park ${h.id} navigation`, JSON.stringify(h.navigation));
			console.log(`settings-park ${h.id} settled`, JSON.stringify(numbers));
			// The range grows by the clearance at navigation time, not after it.
			expect(h.navigation.scrollHeight).toBeGreaterThanOrEqual(CONTENT + clearance);
			expect(numbers.scrollHeight).toBe(h.navigation.scrollHeight);
			expect(numbers.cardTop).toBeGreaterThanOrEqual(numbers.bandBottom - 1);
			expect(numbers.cardTop).toBeLessThanOrEqual(numbers.bandBottom + 1);
			expect(numbers.paddingBottom).toBeGreaterThanOrEqual(clearance);
		} finally {
			h.restore();
		}
	});
}
