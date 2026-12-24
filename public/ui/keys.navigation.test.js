// Chord-to-action wiring at the real keydown seam. No app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { mount } from "./keys.js";
import { resolve } from "./keymap.js";
import { make } from "./test-dom.js";

const sessions = [
	{ id: "s1", title: "One" },
	{ id: "s2", title: "Two" },
	{ id: "s3", title: "Three" },
];

function harness({ activeId = "s1", counts = {}, chords, controls: extra = {} } = {}) {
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
	const app = make("div");
	const calls = { commands: [], invokes: [] };
	const ctx = {
		state: {
			get(key) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return activeId;
				if (key === "settings") return { keybinds: { chords } };
				return undefined;
			},
		},
		command: (name, payload) => calls.commands.push([name, payload]),
		invoke: async (name) => {
			calls.invokes.push(name);
			return name === "unread.list" ? counts : undefined;
		},
	};
	const controls = { app, ...extra };
	mount(target, ctx, controls);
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
	return { fire, calls, app, controls, setActive: (id) => (activeId = id) };
}

const meta = { metaKey: true };

test("nextSession opens the next session and wraps from the last", () => {
	const h = harness();
	h.fire("]", meta);
	expect(h.calls.commands).toEqual([["session.select", { id: "s2" }]]);
	h.setActive("s3");
	h.fire("]", meta);
	expect(h.calls.commands[1]).toEqual(["session.select", { id: "s1" }]);
});

test("previousSession opens the previous session and wraps from the first", () => {
	const h = harness();
	h.fire("[", meta);
	expect(h.calls.commands).toEqual([["session.select", { id: "s3" }]]);
	h.setActive("s2");
	h.fire("[", meta);
	expect(h.calls.commands[1]).toEqual(["session.select", { id: "s1" }]);
});

test("nextUnread skips a read session and wraps", async () => {
	const h = harness({ counts: { s2: 0, s3: 3 } });
	h.fire("]", { ...meta, shiftKey: true });
	await Bun.sleep(0);
	expect(h.calls.commands).toEqual([["session.select", { id: "s3" }]]);
});

test("nextUnread with nothing unread invokes no command, note or banner", async () => {
	const h = harness({ counts: {} });
	h.fire("]", { ...meta, shiftKey: true });
	await Bun.sleep(0);
	expect(h.calls.invokes, "the unread counts were read").toEqual(["unread.list"]);
	expect(h.calls.commands, "nothing unread opens nothing").toEqual([]);
});

test("toggleSidebar flips the attribute twice and the one-column rule follows", async () => {
	const h = harness();
	h.fire("b", meta);
	expect(h.app.dataset.sidebar).toBe("hidden");
	h.fire("b", meta);
	expect(h.app.dataset.sidebar).toBeUndefined();
	const css = await Bun.file(new URL("./keys.css", import.meta.url)).text();
	expect(css).toContain('.app[data-sidebar="hidden"]');
	expect(css).toContain("grid-template-columns: minmax(0, 1fr)");
});

test("a rebound navigation chord replaces its default only", () => {
	const h = harness({ chords: { nextSession: "mod+y" } });
	h.fire("]", meta);
	expect(h.calls.commands).toEqual([]);
	h.fire("y", meta);
	expect(h.calls.commands).toEqual([["session.select", { id: "s2" }]]);
});

const press = (key, mods = {}) => ({
	key,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	shiftKey: false,
	...mods,
});

test("the five navigation chords resolve, arrows under their browser names", () => {
	expect(resolve(press("l", { metaKey: true }))).toBe("focusInput");
	expect(resolve(press("ArrowLeft", { metaKey: true, altKey: true }))).toBe("historyBack");
	expect(resolve(press("ArrowRight", { metaKey: true, altKey: true }))).toBe("historyForward");
	expect(resolve(press("ArrowUp", { altKey: true }))).toBe("previousMessage");
	expect(resolve(press("ArrowDown", { altKey: true }))).toBe("nextMessage");
});

test("history chords drive the one recorder's travel controls, not a command", () => {
	const travel = { back: 0, forward: 0 };
	const h = harness({
		controls: { history: { back: () => travel.back++, forward: () => travel.forward++ } },
	});
	h.fire("ArrowLeft", { ...meta, altKey: true });
	h.fire("ArrowRight", { ...meta, altKey: true });
	expect(travel).toEqual({ back: 1, forward: 1 });
	expect(h.calls.commands).toEqual([]);
});

test("message chords drive the transcript viewport and never issue a command", () => {
	const moved = [];
	const h = harness({
		controls: {
			transcript: {
				previousMessage: () => moved.push("previous"),
				nextMessage: () => moved.push("next"),
			},
		},
	});
	h.fire("ArrowUp", { altKey: true });
	h.fire("ArrowDown", { altKey: true });
	expect(moved).toEqual(["previous", "next"]);
	expect(h.calls.commands).toEqual([]);
});

test("focusInput puts the caret at the end and stays put while a dialog is open", () => {
	const saved = globalThis.document;
	const area = make("textarea");
	area.value = "hello";
	const ranges = [];
	const scrolled = [];
	area.setSelectionRange = (start, end) => ranges.push([start, end]);
	area.scrollIntoView = (options) => scrolled.push(options);
	let paletteOpen = false;
	globalThis.document = { getElementById: (id) => (id === "prompt" ? area : null) };
	try {
		const h = harness({ controls: { palette: { isOpen: () => paletteOpen } } });
		h.fire("l", meta);
		expect(area.focused).toBe(true);
		expect(ranges).toEqual([[5, 5]]);
		expect(scrolled).toEqual([{ block: "nearest" }]);
		area.focused = false;
		paletteOpen = true;
		h.fire("l", meta);
		expect(area.focused).toBe(false);
		expect(ranges).toEqual([[5, 5]]);
	} finally {
		globalThis.document = saved;
	}
});
