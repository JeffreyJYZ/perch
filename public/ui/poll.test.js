import { expect, test } from "bun:test";
import { mount } from "./poll.js";

function harness() {
	const jobs = new Map();
	let next = 0;
	const values = new Map();
	const real = {
		sessionStorage: globalThis.sessionStorage,
		setTimeout: globalThis.setTimeout,
		clearTimeout: globalThis.clearTimeout,
	};
	globalThis.sessionStorage = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => values.set(key, String(value)),
		removeItem: (key) => values.delete(key),
	};
	globalThis.setTimeout = (fn, ms) => {
		const id = ++next;
		jobs.set(id, { fn, ms });
		return id;
	};
	globalThis.clearTimeout = (id) => jobs.delete(id);
	const state = {
		turn: "idle",
		cursor: 0,
		items: [],
		error: "",
		events: [],
		get(key) {
			return key === "turn" ? this.turn : this[key];
		},
		set(key, value) {
			this[key] = value;
		},
		patch(values) {
			Object.assign(this, values);
		},
		applyEvents(events) {
			this.events.push(...events);
		},
	};
	const root = {
		attributes: {},
		setAttribute(key, value) {
			this.attributes[key] = String(value);
		},
	};
	const ctx = { state, invoke: async () => ({ cursor: 0, events: [] }) };
	// Mirror the real quiet invoke: onFailure draws the note, the banner stays put.
	// A non-quiet failure would patch `error`, so the banner assertion is a real proof.
	const failWith = (sentence) => {
		ctx.invoke = async (name, args, options) => {
			if (options?.quiet) {
				options.onFailure?.(sentence);
				return undefined;
			}
			state.patch({ error: sentence });
			return undefined;
		};
	};
	const restore = () => {
		globalThis.sessionStorage = real.sessionStorage;
		globalThis.setTimeout = real.setTimeout;
		globalThis.clearTimeout = real.clearTimeout;
	};
	const nextJob = () => {
		const job = Array.from(jobs.values()).pop();
		jobs.clear();
		return job;
	};
	return { jobs, state, ctx, root, nextJob, restore, values, failWith };
}

test("poll folds events, persists the cursor and returns to idle backoff", async () => {
	const h = harness();
	try {
		const poll = mount(h.root, h.ctx);
		expect(poll.cursorFor("s1")).toBe(0);
		poll.start("s1", 0);
		h.ctx.invoke = async () => ({
			cursor: 4,
			events: [
				{ seq: 1, type: "item", item: { kind: "assistant", text: "hi" } },
				{ seq: 4, type: "status", turn: "idle" },
			],
		});
		await h.nextJob().fn();
		expect(h.state.events.length).toBe(2);
		expect(h.state.cursor).toBe(4);
		expect(h.values.get("perch-crust:cursor:s1")).toBe("4");
		expect(h.nextJob().ms).toBe(1000);
	} finally {
		h.restore();
	}
});

test("a running turn polls at 120 ms and wake never overlaps a poll", async () => {
	const h = harness();
	try {
		const poll = mount(h.root, h.ctx);
		poll.start("s2", 0);
		h.state.turn = "running";
		h.ctx.invoke = async () => {
			await Promise.resolve();
			return { cursor: 1, events: [{ seq: 1, type: "delta", id: "d", text: "x" }] };
		};
		const pending = h.nextJob().fn();
		poll.wake();
		poll.wake();
		expect(h.jobs.size).toBe(1);
		await pending;
		expect(h.jobs.size).toBe(1);
		expect(h.nextJob().ms).toBe(120);
	} finally {
		h.restore();
	}
});

test("a refusal backs off to 2 s and a cleared cursor is gone", async () => {
	const h = harness();
	try {
		const poll = mount(h.root, h.ctx);
		poll.start("s3", 7);
		h.failWith("poll refused: gate shut");
		const pending = h.nextJob().fn();
		poll.clear("s3");
		expect(h.values.has("perch-crust:cursor:s3")).toBe(false);
		await pending;
		expect(h.nextJob().ms).toBe(2000);
	} finally {
		h.restore();
	}
});

test("a failing poll draws one note across ticks, never the banner", async () => {
	const h = harness();
	try {
		const poll = mount(h.root, h.ctx);
		poll.start("s4", 0);
		h.failWith("poll refused: stream lost");
		await h.nextJob().fn(); // first failure
		expect(h.state.items.length).toBe(1);
		expect(h.state.items[0]).toEqual({ kind: "note", text: "poll refused: stream lost" });
		for (let i = 0; i < 5; i++) await h.nextJob().fn(); // retries still fail
		expect(h.state.items.length).toBe(1);
		expect(h.state.error).toBe("");
		expect(h.root.attributes["data-poll"]).toBe("refused");
	} finally {
		h.restore();
	}
});

test("a success clears the latch so a later failure speaks again", async () => {
	const h = harness();
	try {
		const poll = mount(h.root, h.ctx);
		poll.start("s5", 0);
		h.failWith("poll refused: first");
		await h.nextJob().fn();
		expect(h.state.items.length).toBe(1);
		h.ctx.invoke = async () => ({ cursor: 1, events: [] }); // a success
		await h.nextJob().fn();
		expect(h.state.items.length).toBe(1);
		h.failWith("poll refused: second");
		await h.nextJob().fn();
		expect(h.state.items.length).toBe(2);
		expect(h.state.items[1].text).toBe("poll refused: second");
		expect(h.state.error).toBe("");
	} finally {
		h.restore();
	}
});
