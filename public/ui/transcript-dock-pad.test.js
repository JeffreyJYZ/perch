// Every content scroll box reserves the exact height of every open dock at its
// tail, so a control in the transcript, the welcome or the home never clips.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import {
	DOCK_SELECTORS,
	PAD_PROPERTY,
	contentBoxesOf,
	measureDockPad,
	syncDockPad,
	watchDockPad,
} from "./transcript-dock-pad.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CSS = read("./transcript.css");
const ONBOARDING_CSS = read("./onboarding.css");
const HOME_CSS = read("./home.css");
const HOME_SKIN_CSS = read("./home-wave93.css");

function dock(cls, height, hidden = false) {
	const node = make("div");
	node.className = cls;
	node.hidden = hidden;
	node.rect = { height };
	return node;
}

function docWith({ browser = null, terminal = null, transcript = null, welcome = null, home = null } = {}) {
	const boxes = {
		"#transcript": transcript,
		".transcript": transcript,
		"#onboarding-host": welcome,
		".onboarding-host": welcome,
		"#home-host": home,
		".home-host": home,
	};
	return {
		querySelector(selector) {
			if (selector === DOCK_SELECTORS[0]) return browser;
			if (selector === DOCK_SELECTORS[1]) return terminal && !terminal.hidden ? terminal : null;
			return boxes[selector] ?? null;
		},
	};
}

const padOf = (box) => Number.parseFloat(box?.style?.[PAD_PROPERTY] ?? "0px");

test("a closed dock reserves nothing", () => {
	const transcript = make("div");
	const height = syncDockPad(docWith({ transcript }), [transcript]);
	expect(height).toBe(0);
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
});

test("the browser pane's height becomes the transcript's bottom padding", () => {
	const transcript = make("div");
	const browser = dock("browser-pane", 240);
	const doc = docWith({ browser, transcript });
	expect(measureDockPad(doc)).toBe(240);
	expect(syncDockPad(doc, [transcript])).toBe(240);
	expect(transcript.style[PAD_PROPERTY]).toBe("240px");
});

test("the terminal dock counts too, and a hidden one does not", () => {
	const transcript = make("div");
	const terminal = dock("terminal-dock", 180);
	const doc = docWith({ terminal, transcript });
	expect(syncDockPad(doc, [transcript])).toBe(180);
	expect(transcript.style[PAD_PROPERTY]).toBe("180px");

	terminal.hidden = true;
	expect(syncDockPad(doc, [transcript])).toBe(0);
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
});

test("both open docks sum, so neither can clip the last row", () => {
	const transcript = make("div");
	const doc = docWith({
		browser: dock("browser-pane", 240),
		terminal: dock("terminal-dock", 180),
		transcript,
	});
	expect(syncDockPad(doc, [transcript])).toBe(420);
	expect(transcript.style[PAD_PROPERTY]).toBe("420px");
});

test("the welcome and home hosts get the same pad as the transcript", () => {
	const transcript = make("div");
	const welcome = make("div");
	const home = make("div");
	const doc = docWith({
		browser: dock("browser-pane", 240),
		transcript,
		welcome,
		home,
	});
	expect(contentBoxesOf(doc)).toEqual([transcript, welcome, home]);
	expect(syncDockPad(doc)).toBe(240);
	for (const box of [transcript, welcome, home]) expect(box.style[PAD_PROPERTY]).toBe("240px");
});

test("no content control crosses the dock's top edge in any state", () => {
	const transcript = make("div");
	const welcome = make("div");
	const home = make("div");
	const doc = docWith({
		browser: dock("browser-pane", 260),
		transcript,
		welcome,
		home,
	});
	syncDockPad(doc);
	const dockTop = 500; // the box bottoms sit flush with the dock's top edge
	for (const box of [transcript, welcome, home]) {
		// A control at the end of the flow sits one pad above the box bottom.
		// Drop any pad above and this bottom becomes the dock's top edge.
		const controlBottom = dockTop - padOf(box);
		expect(controlBottom).toBeLessThan(dockTop);
		expect(padOf(box)).toBe(260);
	}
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
	const welcome = make("div");
	const browser = dock("browser-pane", 240);
	const doc = docWith({ browser, transcript, welcome });
	const watch = watchDockPad(doc, { Observer, win });
	expect(observed).toEqual([browser]);
	expect(transcript.style[PAD_PROPERTY]).toBe("240px");
	expect(welcome.style[PAD_PROPERTY]).toBe("240px");
	browser.rect = { height: 320 };
	listeners.resize();
	expect(transcript.style[PAD_PROPERTY]).toBe("320px");
	expect(welcome.style[PAD_PROPERTY]).toBe("320px");
	watch.stop();
	expect(observed).toEqual([]);
	expect(listeners.resize).toBeUndefined();
	expect(transcript.style[PAD_PROPERTY]).toBe("0px");
	expect(welcome.style[PAD_PROPERTY]).toBe("0px");
});

test("every scroll box derives padding-bottom from the dock height", () => {
	const block = (css, selector) => {
		const at = css.indexOf(`${selector} {`);
		expect(at).toBeGreaterThanOrEqual(0);
		return css.slice(at, css.indexOf("}", at));
	};
	const pad = "padding-bottom: var(--dock-pad,";
	expect(block(CSS, ".transcript")).toContain(`${pad} var(--tr-gutter));`);
	expect(block(CSS, ".transcript.transcript-panel")).toContain(`${pad} var(--tr-gutter));`);
	expect(block(ONBOARDING_CSS, ".onboarding-host")).toContain(`${pad} var(--tr-gutter, 24px));`);
	expect(block(HOME_CSS, ".home-host")).toContain(`${pad} 28px);`);
	expect(block(HOME_SKIN_CSS, ".app .home-host")).toContain(`${pad} var(--p-space-6));`);
});
