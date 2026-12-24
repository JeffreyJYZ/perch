import { expect, test } from "bun:test";
import { mount, rowText } from "./debug-bar.js";
import { all, find, make, textOf } from "./test-dom.js";
import { resolve } from "./keymap.js";
import { mount as mountKeys } from "./keys.js";

const row = (sec, level, source, event, msg, extra = {}) =>
	Object.assign(
		{ ts: `2026-11-20T10:00:0${sec}.000Z`, level, source, event, msg, pid: 1, seq: sec },
		extra,
	);
const lines = [
	row(0, "info", "app", "dispatch session.list ok", "listed", { shape: ["id"] }),
	row(1, "warn", "bridge", "bridge.invoke", "slow", { ms: 900 }),
	row(2, "error", "page", "page.error", "boom"),
	row(3, "trace", "app", "trace.line", "quiet"),
];
const flush = async () => {
	for (let i = 0; i < 4; i++) await Promise.resolve();
};
const info = "10:00:00.000 · info · app · dispatch session.list ok · listed";
const infoCells = info.replaceAll(" · ", "·");

function rig(answer = { records: lines }, failure = null) {
	const previous = globalThis.document,
		w0 = globalThis.window;
	const n0 = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const si0 = globalThis.setInterval,
		ci0 = globalThis.clearInterval;
	const calls = [],
		timers = [],
		cleared = [],
		writes = [];
	globalThis.document = { createElement: make, head: make("head"), visibilityState: "visible" };
	globalThis.setInterval = (fn, ms) => {
		timers.push({ fn, ms });
		return timers.length;
	};
	globalThis.clearInterval = (id) => {
		cleared.push(id);
	};
	Object.defineProperty(globalThis, "navigator", {
		configurable: true,
		writable: true,
		value: {
			clipboard: {
				writeText: async (t) => {
					writes.push(t);
				},
			},
		},
	});
	const invoke = async (...a) => {
		calls.push(a);
		if (failure) throw new Error(failure);
		return structuredClone(answer);
	};
	globalThis.window = { crust: { invoke } };
	const root = make("div");
	const bar = mount(root, null);
	return {
		bar,
		calls,
		timers,
		cleared,
		writes,
		find: (cls) => find(root, cls),
		rows: () => all(root, "debug-row"),
		tick: () => {
			for (const { fn } of timers) fn();
		},
		restore() {
			globalThis.document = previous;
			globalThis.window = w0;
			globalThis.setInterval = si0;
			globalThis.clearInterval = ci0;
			if (n0) Object.defineProperty(globalThis, "navigator", n0);
			else delete globalThis.navigator;
		},
	};
}

test("opening invokes the plugin three-argument form; closing stops the interval", async () => {
	const r = rig();
	try {
		expect(r.find("debug-bar").hidden).toBe(true);
		r.bar.toggle();
		await flush();
		expect(r.calls).toEqual([["logging", "tail", { limit: 200, level: "debug" }]]);
		expect(r.timers).toHaveLength(1);
		expect(r.timers[0].ms).toBe(2000);
		expect(r.find("debug-bar").hidden).toBe(false);
		r.bar.toggle();
		expect(r.cleared).toEqual([1]); // closing stops the refresh interval for good
		expect(r.find("debug-bar").hidden).toBe(true);
		const before = r.calls.length;
		r.tick();
		await flush();
		expect(r.calls.length).toBe(before); // a stale tick after close does nothing
	} finally {
		r.restore();
	}
});

test("a level filter is passed through and the rendered rows match it", async () => {
	const r = rig();
	try {
		r.bar.toggle();
		await flush();
		expect(r.rows()).toHaveLength(3); // debug and above hides the trace line
		expect(textOf(r.rows()[0])).toContain(infoCells);
		expect(rowText(r.bar.data()[0])).toBe(info);
		// Extra fields live in the title, never inline.
		expect(JSON.parse(r.rows()[0].attributes.title).shape).toEqual(["id"]);
		expect(textOf(r.find("debug-rows"))).not.toContain('"shape"');
		const level = r.find("debug-level");
		level.value = "warn";
		level.fire("change");
		expect(r.rows()).toHaveLength(2); // warn + error
		await r.bar.refresh();
		expect(r.calls.at(-1)).toEqual(["logging", "tail", { limit: 200, level: "warn" }]);
		const source = r.find("debug-source");
		source.value = "app";
		source.fire("change");
		expect(r.rows()).toHaveLength(0);
		expect(textOf(r.find("debug-empty"))).toBe("No matching log lines. Try a different filter.");
	} finally {
		r.restore();
	}
});

test("a refusal is drawn verbatim and the bar does not retry", async () => {
	const r = rig({ records: [] }, "forbidden: logging:tail not granted to main");
	try {
		r.bar.toggle();
		await flush();
		expect(textOf(r.find("debug-refusal"))).toBe("forbidden: logging:tail not granted to main");
		expect(r.calls).toHaveLength(1);
		r.tick();
		await flush();
		expect(r.calls).toHaveLength(1);
		r.bar.close();
		r.bar.toggle();
		await flush();
		expect(r.calls).toHaveLength(1); // reopening a refused bar stays stopped
	} finally {
		r.restore();
	}
});

test("Copy writes exactly the visible rows as text", async () => {
	const r = rig();
	try {
		r.bar.toggle();
		await flush();
		const source = r.find("debug-source");
		source.value = "bridge";
		source.fire("change");
		expect(r.rows()).toHaveLength(1);
		r.find("debug-copy").click();
		await flush();
		expect(r.writes).toEqual(["10:00:01.000 · warn · bridge · bridge.invoke · slow"]);
		expect(textOf(r.find("debug-status"))).toBe("Copied");
	} finally {
		r.restore();
	}
});

test("an empty tail draws the exact empty line", async () => {
	const r = rig({ records: [] });
	try {
		r.bar.toggle();
		await flush();
		expect(textOf(r.find("debug-empty"))).toBe("No log lines yet. Run the app to record events.");
	} finally {
		r.restore();
	}
});

test("the debug chord resolves in keymap and reaches the bar through keys", () => {
	const ev = (key, mods = {}) => ({ key, ...mods });
	expect(resolve(ev("d", { metaKey: true, shiftKey: true }))).toBe("debug");
	expect(resolve(ev("d", { metaKey: true }))).toBe(null);
	expect(resolve(ev("d", { metaKey: true, shiftKey: true }), { debug: "" })).toBe(null);
	const target = make("div");
	let toggles = 0;
	mountKeys(
		target,
		{},
		{
			debug: {
				toggle: () => {
					toggles++;
				},
			},
		},
	);
	target.fire("keydown", ev("d", { metaKey: true, shiftKey: true }));
	expect(toggles).toBe(1);
});
