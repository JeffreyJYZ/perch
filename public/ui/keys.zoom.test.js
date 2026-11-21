import { expect, test } from "bun:test";
import { DEFAULT_CHORDS, resolve } from "./keymap.js";
import { mount } from "./keys.js";

function harness(chords) {
	const listeners = [];
	const target = {
		addEventListener(type, fn) {
			listeners.push([type, fn]);
		},
		removeEventListener(type, fn) {
			const at = listeners.findIndex((entry) => entry[0] === type && entry[1] === fn);
			if (at >= 0) listeners.splice(at, 1);
		},
	};
	const calls = [];
	let prevented = 0;
	const ctx = {
		state: { get: (key) => (key === "settings" ? { keybinds: { chords } } : undefined) },
		command: (name) => calls.push(name),
	};
	mount(target, ctx, {});
	const fire = (key, mods = {}) => {
		const event = {
			key,
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			shiftKey: false,
			preventDefault: () => { prevented++; },
			...mods,
		};
		for (const [type, fn] of [...listeners]) if (type === "keydown") fn(event);
	};
	return { fire, calls, prevented: () => prevented };
}

test("Cmd+0 is the one bindable zoom action", () => {
	expect(DEFAULT_CHORDS.zoomReset).toBe("mod+0");
	const event = { key: "0", metaKey: true, ctrlKey: false, altKey: false, shiftKey: false };
	expect(resolve(event)).toBe("zoomReset");
});

test("Cmd+0 reaches view.zoomReset and prevents the browser default", () => {
	const h = harness(undefined);
	h.fire("0", { metaKey: true });
	expect(h.calls).toEqual(["view.zoomReset"]);
	expect(h.prevented()).toBe(1);
});

test("rebinding moves the action off Cmd+0", () => {
	const h = harness({ zoomReset: "mod+alt+0" });
	h.fire("0", { metaKey: true });
	expect(h.calls).toEqual([]);
	h.fire("0", { metaKey: true, altKey: true });
	expect(h.calls).toEqual(["view.zoomReset"]);
});
