// The transcript reserves the exact height of every open dock at its tail.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import {
	DOCK_SELECTORS,
	PAD_PROPERTY,
	measureDockPad,
	syncDockPad,
	watchDockPad,
} from "./transcript-dock-pad.js";

const CSS = readFileSync(new URL("./transcript.css", import.meta.url), "utf8");

function dock(cls, height, hidden = false) {
	const node = make("div");
	node.className = cls;
	node.hidden = hidden;
	node.rect = { height };
	return node;
}

function docWith({ browser = null, terminal = null, transcript = null } = {}) {
	return {
		querySelector(selector) {
			if (selector === DOCK_SELECTORS[0]) return browser;
			if (selector === DOCK_SELECTORS[1]) return terminal && !terminal.hidden ? terminal : null;
			if (selector === "#transcript") return transcript;
			return null;
		},
	};
}

test("a closed dock reserves nothing", () => {
	const transcript = make("div");
	const height = syncDockPad(docWith({ transcript }), transcript);
	expect(height).toBe(0);
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
});

test("the browser pane's height becomes the transcript's bottom padding", () => {
	const transcript = make("div");
	const browser = dock("browser-pane", 240);
	const doc = docWith({ browser, transcript });
	expect(measureDockPad(doc)).toBe(240);
	expect(syncDockPad(doc, transcript)).toBe(240);
	expect(transcript.style[PAD_PROPERTY]).toBe("240px");
});

test("the terminal dock counts too, and a hidden one does not", () => {
	const transcript = make("div");
	const terminal = dock("terminal-dock", 180);
	const doc = docWith({ terminal, transcript });
	expect(syncDockPad(doc, transcript)).toBe(180);
	expect(transcript.style[PAD_PROPERTY]).toBe("180px");

	terminal.hidden = true;
	expect(syncDockPad(doc, transcript)).toBe(0);
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
});

test("both open docks sum, so neither can clip the last row", () => {
	const transcript = make("div");
	const doc = docWith({
		browser: dock("browser-pane", 240),
		terminal: dock("terminal-dock", 180),
		transcript,
	});
	expect(syncDockPad(doc, transcript)).toBe(420);
	expect(transcript.style[PAD_PROPERTY]).toBe("420px");
});

test("a resize watcher re-measures and stop clears the reservation", () => {
	const observed = [];
	const listeners = {};
	const Observer = class {
		constructor(fn) { this.fn = fn; }
		observe(node) { observed.push(node); }
		disconnect() { observed.length = 0; }
	};
	const win = {
		addEventListener(name, fn) { listeners[name] = fn; },
		removeEventListener(name) { delete listeners[name]; },
	};
	const transcript = make("div");
	const browser = dock("browser-pane", 240);
	const doc = docWith({ browser, transcript });
	const watch = watchDockPad(doc, { Observer, win });
	expect(observed).toEqual([browser]);
	expect(transcript.style[PAD_PROPERTY]).toBe("240px");
	browser.rect = { height: 320 };
	listeners.resize();
	expect(transcript.style[PAD_PROPERTY]).toBe("320px");
	watch.stop();
	expect(observed).toEqual([]);
	expect(listeners.resize).toBeUndefined();
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
});

test("both transcript scroll rules derive padding-bottom from the dock height", () => {
	const block = (selector) => {
		const at = CSS.indexOf(`${selector} {`);
		expect(at).toBeGreaterThanOrEqual(0);
		return CSS.slice(at, CSS.indexOf("}", at));
	};
	expect(block(".transcript")).toContain("padding-bottom: var(--dock-pad, var(--tr-gutter));");
	expect(block(".transcript.transcript-panel")).toContain(
		"padding-bottom: var(--dock-pad, var(--tr-gutter));",
	);
});
