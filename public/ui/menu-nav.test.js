// The one navigation implementation shared by keys.js chords and the Go menu rows.
// No app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { cycle, cycleUnread, createMenuNav } from "./menu-nav.js";
import { find, make } from "./test-dom.js";

const sessions = [
	{ id: "s1", title: "One" },
	{ id: "s2", title: "Two" },
	{ id: "s3", title: "Three" },
];

function harness({ activeId = "s1", counts = {}, controls: extra = {}, openSession } = {}) {
	const calls = { commands: [], invokes: [], opened: [], closed: [], history: [] };
	const controls = {
		palette: { open: () => calls.history.push("palette") },
		tabs: { close: (id) => calls.closed.push(id) },
		history: { back: () => calls.history.push("back"), forward: () => calls.history.push("forward") },
		...extra,
	};
	const ctx = {
		state: {
			get(key) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return activeId;
				return undefined;
			},
		},
		command: (name, payload) => calls.commands.push([name, payload]),
		invoke: async (name) => {
			calls.invokes.push(name);
			return name === "unread.list" ? counts : undefined;
		},
	};
	const nav = createMenuNav({
		ctx,
		controls,
		openSession: (id) => calls.opened.push(id),
	});
	return { calls, controls, ctx, nav, openSession };
}

test("cycle is one body: forward wraps from the last, back from the first", () => {
	const h = harness();
	cycle(h.ctx, 1);
	cycle(h.ctx, -1);
	expect(h.calls.commands).toEqual([
		["session.select", { id: "s2" }],
		["session.select", { id: "s3" }],
	]);
});

test("cycle with no sessions or no active id answers nothing unsafe", () => {
	const empty = harness();
	empty.ctx.state.get = (key) => (key === "sessions" ? [] : undefined);
	cycle(empty.ctx, 1);
	expect(empty.calls.commands).toEqual([]);
});

test("cycleUnread skips read sessions, wraps and opens nothing unread", async () => {
	const h = harness({ counts: { s2: 0, s3: 3 } });
	await cycleUnread(h.ctx, 1);
	expect(h.calls.invokes).toEqual(["unread.list"]);
	expect(h.calls.commands).toEqual([["session.select", { id: "s3" }]]);
	const quiet = harness({ counts: {} });
	await cycleUnread(quiet.ctx, 1);
	expect(quiet.calls.commands).toEqual([]);
});

test("the four Go cycle rows call the SAME cycle functions the chords use", async () => {
	const h = harness({ counts: { s1: 2, s3: 1 } });
	expect(h.nav("session.next")).toBe(true);
	expect(h.nav("session.previous")).toBe(true);
	expect(h.nav("session.nextUnread")).toBe(true);
	expect(h.nav("session.previousUnread")).toBe(true);
	await Bun.sleep(0);
	const fromRows = h.calls.commands;
	const direct = harness({ counts: { s1: 2, s3: 1 } });
	cycle(direct.ctx, 1);
	cycle(direct.ctx, -1);
	await cycleUnread(direct.ctx, 1);
	await cycleUnread(direct.ctx, -1);
	expect(fromRows).toEqual(direct.calls.commands);
});

test("Back and Forward drive the existing controls.history", () => {
	const h = harness();
	h.nav("session.back");
	h.nav("session.forward");
	expect(h.calls.history).toEqual(["back", "forward"]);
});

test("Open Session… opens the picker; a row with an id opens that session", () => {
	const h = harness();
	h.nav("session.open");
	h.nav("session.open", { id: "s2" });
	expect(h.calls.history).toEqual(["palette"]);
	expect(h.calls.opened).toEqual(["s2"]);
});

test("Close Tab closes the active tab through the tabs control", () => {
	const h = harness();
	h.nav("tab.close");
	h.nav("tab.close", { id: "s3" });
	expect(h.calls.closed).toEqual(["s1", "s3"]);
});

test("an action that is not a parked menu action is left to the commander", () => {
	const h = harness();
	expect(h.nav("command.run")).toBe(false);
	expect(h.calls.commands).toEqual([]);
});

test("the View Browser row toggles one self-mounted pane, then closes it", async () => {
	const prev = {
		doc: globalThis.document,
		win: globalThis.window,
		observer: globalThis.ResizeObserver,
	};
	const calls = [];
	const rect = { x: 2, y: 3, width: 420, height: 240 };
	const create = (tag) => {
		const node = make(tag);
		node.getBoundingClientRect = () => ({ ...rect });
		return node;
	};
	const doc = { createElement: create, head: make("head"), body: make("body") };
	const composer = make("div");
	composer.id = "composer";
	const main = make("main");
	main.append(composer);
	doc.body.append(main);
	composer.parentNode = main; // test-dom uses `.parent`; production inserts before `parentNode`
	doc.getElementById = (id) => (id === "composer" ? composer : null);
	const win = {
		crust: {
			async invoke(namespace, command, args) {
				calls.push({ namespace, command, args });
				return command === "state"
					? { ok: true, loading: false, title: "GitHub" }
					: { ok: true };
			},
		},
		addEventListener() {},
		removeEventListener() {},
	};
	globalThis.document = doc;
	globalThis.window = win;
	globalThis.ResizeObserver = class { observe() {} disconnect() {} };
	try {
		const h = harness();
		expect(h.nav("browser.toggle")).toBe(true);
		await Bun.sleep(0);
		expect(calls.map((call) => call.command)).toEqual(["open", "state"]);
		expect(calls[0].args.bounds).toEqual({ x: 2, y: 3, width: 420, height: 240 });
		expect(h.nav("browser.toggle")).toBe(true);
		await Bun.sleep(0);
		expect(calls.at(-1).command).toBe("close");
		expect(find(doc.body, "browser-pane")).toBe(null);
	} finally {
		globalThis.document = prev.doc;
		globalThis.window = prev.win;
		globalThis.ResizeObserver = prev.observer;
	}
});

test("the Terminal row toggles the one terminal control mounted in app.js", () => {
	let toggles = 0;
	const h = harness({
		controls: {
			terminal: {
				toggle: () => {
					toggles += 1;
				},
			},
		},
	});
	expect(h.nav("terminal.toggle")).toBe(true);
	expect(toggles).toBe(1);
	// The optional chain keeps the seam harmless before the dock has mounted.
	const bare = harness();
	expect(bare.nav("terminal.toggle")).toBe(true);
});
