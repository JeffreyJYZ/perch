// Wave 42 chords at the real keydown seam: previous unread, the bottom dock,
// and the review disclosure. No app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { mount } from "./keys.js";
import { resolve } from "./keymap.js";
import { make, find } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const sessions = [{ id: "s1" }, { id: "s2" }, { id: "s3" }];
const meta = { metaKey: true };
const shift = { metaKey: true, shiftKey: true };
const press = (key, mods = {}) => ({
	key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods,
});

function harness({ activeId = "s1", counts = {}, chords, controls: extra = {} } = {}) {
	const listeners = [];
	const target = {
		addEventListener(type, fn) { listeners.push([type, fn]); },
		removeEventListener(type, fn) {
			const at = listeners.findIndex(([t, f]) => t === type && f === fn);
			if (at >= 0) listeners.splice(at, 1);
		},
	};
	const calls = { commands: [], invokes: [] };
	let active = activeId;
	const ctx = {
		state: {
			get(key) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return active;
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
	mount(target, ctx, extra);
	const fire = (key, mods = {}) => {
		for (const [type, fn] of [...listeners]) if (type === "keydown") fn(press(key, mods));
	};
	return { fire, calls, setActive: (id) => (active = id) };
}

test("previousUnread walks back, skips read sessions and wraps", async () => {
	const h = harness({ counts: { s1: 9, s2: 0, s3: 2 } }); // s2 read, s3 unread
	h.fire("[", shift);
	await Bun.sleep(0);
	expect(h.calls.commands).toEqual([["session.select", { id: "s3" }]]);
	h.setActive("s2"); // backward from s2 must skip s1? s1 unread, so it lands on s1
	h.fire("[", shift);
	await Bun.sleep(0);
	expect(h.calls.commands[1]).toEqual(["session.select", { id: "s1" }]);
});

test("previousUnread with nothing unread issues no command", async () => {
	const h = harness({ counts: {} });
	h.fire("[", shift);
	await Bun.sleep(0);
	expect(h.calls.invokes).toEqual(["unread.list"]);
	expect(h.calls.commands).toEqual([]);
});

test("the three new chords resolve to their defaults", () => {
	expect(resolve(press("[", shift))).toBe("previousUnread");
	expect(resolve(press("j", meta))).toBe("toggleBottomPanel");
	expect(resolve(press("r", shift))).toBe("toggleReview");
});

test("a rebind replaces the default chord for the new actions", () => {
	const jobs = make("div");
	const schedule = make("div");
	const h = harness({
		chords: { toggleBottomPanel: "mod+g", toggleReview: "mod+shift+e" },
		controls: { jobsHost: jobs, scheduleHost: schedule },
	});
	h.fire("j", meta); // the default is dead
	expect(jobs.hidden).toBe(false);
	h.fire("g", meta);
	expect(jobs.hidden).toBe(true);
	expect(schedule.hidden).toBe(true);
	// A fake transcript root with no review row answers nothing.
	const controls = { transcriptRoot: make("div") };
	const other = harness({ chords: { toggleReview: "mod+shift+e" }, controls });
	other.fire("r", shift); // default dead
	other.fire("e", shift);
});

test("mod+j hides both docks and shows them again with jobs intact", () => {
	const jobs = make("div");
	const schedule = make("div");
	const job = make("div");
	job.className = "job-row";
	job.textContent = "backup";
	jobs.append(job);
	const entry = make("div");
	schedule.append(entry);
	const h = harness({ controls: { jobsHost: jobs, scheduleHost: schedule } });
	h.fire("j", meta);
	expect(jobs.hidden).toBe(true);
	expect(schedule.hidden).toBe(true);
	expect(jobs.children[0]).toBe(job); // content and order survive the hide
	expect(schedule.children[0]).toBe(entry);
	h.fire("j", meta);
	expect(jobs.hidden).toBe(false);
	expect(schedule.hidden).toBe(false);
	expect(jobs.children[0]).toBe(job); // and the show
	expect(jobs.children[0].textContent).toBe("backup");
});

const ITEMS = [
	{ kind: "user", text: "fix it" },
	{ kind: "assistant", text: "worked" },
	{ kind: "tool", name: "write", status: "ok", target: "a.ts" },
	{ kind: "assistant", text: "done" },
];

function reviewHarness() {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) { const n = make("text"); n.textContent = value; return n; },
	};
	const calls = [];
	const subs = new Set();
	const ctx = {
		subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
		emit() { for (const fn of Array.from(subs)) fn([]); },
		command() {},
		invoke: async (name, args) => {
			calls.push({ name, args });
			return name === "diff" ? { ok: true, files: [{ path: "a.ts", diff: "+x" }] } : undefined;
		},
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	state.patch({ items: ITEMS });
	const root = make("div");
	mountTranscript(root, ctx);
	const listeners = [];
	const target = {
		addEventListener(type, fn) { listeners.push([type, fn]); },
		removeEventListener(type, fn) {
			const at = listeners.findIndex(([t, f]) => t === type && f === fn);
			if (at >= 0) listeners.splice(at, 1);
		},
	};
	const controls = { transcriptRoot: root };
	mount(target, ctx, controls);
	const fire = () => {
		for (const [, fn] of [...listeners]) fn(press("r", shift));
	};
	return {
		fire, calls, root, row: find(root, "tr-review"),
		settle: () => new Promise((resolve) => setTimeout(resolve, 0)),
		restore() { globalThis.document = previous; },
	};
}

test("toggleReview opens the newest row and does not call diff twice", async () => {
	const h = reviewHarness();
	try {
		expect(h.row).not.toBe(null);
		expect(h.row.open).not.toBe(true);
		h.fire();
		await h.settle();
		expect(h.row.open).toBe(true);
		expect(h.calls).toEqual([{ name: "diff", args: { id: "s1" } }]);
		expect(h.calls).toHaveLength(1);
		// A second press on an open row must not ask again.
		h.fire();
		await h.settle();
		expect(h.calls).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("toggleReview with no reviewed row answers nothing", async () => {
	const h = reviewHarness();
	try {
		h.row.remove(); // no reviewed turn in the transcript
		h.fire();
		await h.settle();
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});
