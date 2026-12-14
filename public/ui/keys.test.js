import { expect, test } from "bun:test";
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
	const calls = { opened: 0, commands: [] };
	const ctx = {
		state: { get: (key) => (key === "settings" ? { keybinds: { chords } } : undefined) },
		command: (name) => calls.commands.push(name),
	};
	const detach = mount(target, ctx, { search: { open: () => calls.opened++ } });
	const fire = (key, mods = {}) => {
		const event = {
			key,
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			shiftKey: false,
			preventDefault() {},
			...mods,
		};
		for (const [type, fn] of [...listeners]) if (type === "keydown") fn(event);
	};
	return { fire, calls, detach, listeners };
}

test("a rebound search chord opens the bar; the chord it replaced does nothing", () => {
	const h = harness({ search: "mod+y" });
	h.fire("f", { metaKey: true }); // the old chord
	expect(h.calls.opened).toBe(0);
	h.fire("y", { metaKey: true }); // the saved chord
	expect(h.calls.opened).toBe(1);
});

test("with no saved table the page still answers today's chords", () => {
	const h = harness(undefined);
	h.fire("f", { metaKey: true });
	expect(h.calls.opened).toBe(1);
	h.fire(",", { metaKey: true });
	expect(h.calls.commands).toEqual(["settings.open"]);
});

test("mod+. cycles the agent through the commander", () => {
	const h = harness(undefined);
	h.fire(".", { metaKey: true });
	expect(h.calls.commands).toEqual(["mode.cycle"]);
});

test("detaching removes the listener", () => {
	const h = harness(undefined);
	h.detach();
	h.fire("f", { metaKey: true });
	expect(h.calls.opened).toBe(0);
	expect(h.listeners).toHaveLength(0);
});

test("a modifier-less chord does not fire while a textarea is focused", () => {
	const listeners = [];
	const textarea = { tagName: "TEXTAREA", isContentEditable: false, getAttribute: () => null };
	const target = {
		activeElement: textarea,
		addEventListener(type, fn) {
			listeners.push([type, fn]);
		},
		removeEventListener(type, fn) {
			const at = listeners.findIndex((entry) => entry[0] === type && entry[1] === fn);
			if (at >= 0) listeners.splice(at, 1);
		},
	};
	let prevented = false;
	const ctx = {
		state: { get: (key) => (key === "settings" ? { keybinds: { chords: { shortcuts: "shift+?" } } } : undefined) },
		command: () => {},
	};
	const detach = mount(target, ctx, { search: { open: () => {} } });
	const event = {
		key: "?",
		shiftKey: true,
		metaKey: false,
		ctrlKey: false,
		altKey: false,
		preventDefault() {
			prevented = true;
		},
	};
	for (const [type, fn] of [...listeners]) if (type === "keydown") fn(event);
	expect(prevented).toBe(false);
	detach();
});

test("a modifier chord still fires while a textarea is focused", () => {
	const listeners = [];
	const textarea = { tagName: "TEXTAREA", isContentEditable: false, getAttribute: () => null };
	const target = {
		activeElement: textarea,
		addEventListener(type, fn) {
			listeners.push([type, fn]);
		},
		removeEventListener(type, fn) {
			const at = listeners.findIndex((entry) => entry[0] === type && entry[1] === fn);
			if (at >= 0) listeners.splice(at, 1);
		},
	};
	const calls = { opened: 0 };
	const ctx = {
		state: { get: () => undefined },
		command: () => {},
	};
	mount(target, ctx, { palette: { open: () => calls.opened++ }, search: { open: () => {} } });
	const event = {
		key: "k",
		shiftKey: false,
		metaKey: true,
		ctrlKey: false,
		altKey: false,
		preventDefault() {},
	};
	for (const [type, fn] of [...listeners]) if (type === "keydown") fn(event);
	expect(calls.opened).toBe(1);
});
