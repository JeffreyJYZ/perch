// Grid proof for the dock reservation. The measured dock height is off-grid on
// the six failing audit rows (102 and 222), so the applied pad must be the next
// multiple of four: on the grid, and never short of the dock it clears.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import {
	GRID,
	PAD_PROPERTY,
	applyDockPad,
	gridPad,
	syncDockPad,
} from "./transcript-dock-pad.js";

// The six rows the committed geometry report flags, read from its measured column.
const ROWS = [
	["terminal", "dark", 102],
	["terminal", "light", 102],
	["browser-dock-chrome", "dark", 222],
	["browser-dock-chrome", "light", 222],
	["browser-dock-error", "dark", 222],
	["browser-dock-error", "light", 222],
];

function dock(height) {
	const node = make("div");
	node.className = "browser-pane";
	node.rect = { height };
	return node;
}

function boxesOf() {
	return { transcript: make("div"), welcome: make("div"), home: make("div") };
}

function docWith(browser, boxes) {
	const named = {
		"#transcript": boxes.transcript,
		".transcript": boxes.transcript,
		"#onboarding-host": boxes.welcome,
		".onboarding-host": boxes.welcome,
		"#home-host": boxes.home,
		".home-host": boxes.home,
	};
	return {
		querySelector(selector) {
			if (selector === ".browser-pane") return browser;
			if (selector === ".terminal-dock:not([hidden])") return null;
			return named[selector] ?? null;
		},
	};
}

const padOf = (box) => Number.parseFloat(box.style[PAD_PROPERTY] ?? "0px");

test("gridPad ceilings to four without ever under-reserving", () => {
	expect(GRID).toBe(4);
	for (const [height, expected] of [
		[0, 0],
		[1, 4],
		[100.5, 104],
		[102, 104],
		[140, 140],
		[222, 224],
		[240, 240],
		[-5, 0],
		[Number.NaN, 0],
	]) {
		const pad = gridPad(height);
		expect(pad).toBe(expected);
		expect(pad % GRID).toBe(0);
		expect(pad).toBeGreaterThanOrEqual(Math.max(0, Number.isFinite(height) ? height : 0));
	}
});

test("applyDockPad writes the rounded pad and returns the measured height", () => {
	const box = make("div");
	expect(applyDockPad(box, 222)).toBe(222);
	expect(box.style[PAD_PROPERTY]).toBe("224px");
	expect(applyDockPad(box, 0)).toBe(0);
	expect(PAD_PROPERTY in box.style).toBe(false); // no dock: let the CSS gutter fallback apply
});

test("closing a dock removes the property instead of writing a zero pad", () => {
	const box = make("div");
	applyDockPad(box, 102);
	expect(box.style[PAD_PROPERTY]).toBe("104px");
	applyDockPad(box, 0);
	expect(PAD_PROPERTY in box.style).toBe(false);
	for (const empty of [0, -5, Number.NaN, undefined]) {
		applyDockPad(box, 102);
		expect(applyDockPad(box, empty)).toBe(empty);
		expect(PAD_PROPERTY in box.style).toBe(false);
	}
});

test("all three content boxes are on-grid and clear their dock in both themes", () => {
	const lines = [];
	for (const [surface, theme, height] of ROWS) {
		const boxes = boxesOf();
		expect(syncDockPad(docWith(dock(height), boxes))).toBe(height);
		const pads = {};
		for (const [name, box] of Object.entries(boxes)) {
			const pad = padOf(box);
			expect(pad % GRID).toBe(0);
			expect(pad).toBeGreaterThanOrEqual(height);
			pads[name] = pad;
		}
		lines.push(`${surface} (${theme}) dock=${height} transcript=${pads.transcript} welcome=${pads.welcome} home=${pads.home}`);
	}
	console.log("dock pad per box:", lines.join(" | "));
});

test("the welcome action stays above the dock top after rounding up", () => {
	const dockTop = 500; // the content box bottoms sit flush with the dock's top edge
	const lines = [];
	for (const [surface, theme, height] of ROWS) {
		const boxes = boxesOf();
		syncDockPad(docWith(dock(height), boxes));
		const pad = padOf(boxes.welcome);
		const actionBottom = dockTop - pad; // the primary action sits one pad above the box bottom
		expect(actionBottom).toBeLessThan(dockTop);
		expect(actionBottom).toBeLessThanOrEqual(dockTop - height); // rounding only adds clearance
		lines.push(`${surface} (${theme}) actionBottom=${actionBottom} dockTop=${dockTop} clearance=${dockTop - actionBottom}`);
	}
	console.log("welcome action vs dock:", lines.join(" | "));
});
