// The chord and the palette row must reach the same toggle the terminal dock published.
// No app launch: a fake bridge-free ctx is enough for both seams.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountKeys } from "./keys.js";
import { mount as mountPalette, ACTIONS } from "./palette.js";
import { BINDABLE, DEFAULT_CHORDS, resolve } from "./keymap.js";

const press = (key, mods = {}) => ({
	key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods,
});
const chord = () => press("`", { metaKey: true, shiftKey: true });

function harness() {
	const savedDocument = globalThis.document;
	const prompt = make("textarea");
	const doc = {
		documentElement: make("html"),
		activeElement: null,
		body: make("body"),
		createElement: make,
		getElementById: (id) => (id === "prompt" ? prompt : null),
		addEventListener() {},
	};
	globalThis.document = doc;
	const calls = [];
	const ctx = {
		state: {
			get: (key) => (key === "sessions" ? [] : undefined),
			set() {},
			patch() {},
		},
		command() {},
		invoke: async () => undefined,
		subscribe: () => () => {},
		terminal: { toggle: () => calls.push("toggle") },
	};
	const listeners = [];
	const target = {
		addEventListener(type, fn) {
			if (type === "keydown") listeners.push(fn);
		},
		removeEventListener() {},
	};
	mountKeys(target, ctx, {});
	const palette = mountPalette(make("div"), ctx);
	return {
		calls, palette,
		pressChord: (event = chord()) => {
			for (const fn of listeners) fn(event);
		},
		row: () => palette.rows().find((node) => node.getAttribute("aria-label") === "Terminal"),
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("mod+shift+` is bindable, defaults to the dock, and resolves from either shifted glyph", () => {
	expect(BINDABLE).toContain("toggleTerminal");
	expect(DEFAULT_CHORDS.toggleTerminal).toBe("mod+shift+`");
	expect(resolve(chord())).toBe("toggleTerminal");
	expect(resolve(press("~", { metaKey: true, shiftKey: true }))).toBe("toggleTerminal");
});

test("the chord and the palette row call the one terminal toggle", async () => {
	const h = harness();
	try {
		expect(ACTIONS.find((entry) => entry.label === "Terminal")).toBeDefined();
		h.pressChord();
		expect(h.calls).toEqual(["toggle"]);
		h.palette.open();
		const row = h.row();
		expect(row).toBeDefined();
		row.fire("click");
		await Bun.sleep(0);
		expect(h.calls).toEqual(["toggle", "toggle"]);
	} finally {
		h.restore();
	}
});
