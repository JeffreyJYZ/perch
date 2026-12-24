// The sequence itself: which opener may write state, when a gated command may run, and the
// bounded wait that releases the queue when a bridge call never answers.
import { expect, test } from "bun:test";
import { HOLD_TIMEOUT_LINE, HOLD_TIMEOUT_MS, createSessionBoot } from "./session-boot.js";

const tick = () => Bun.sleep(0);

/** A clock a test fires by hand, so the deadline is never real wall-clock time. */
function clock() {
	const timers = new Map();
	const delays = [];
	let id = 0;
	return {
		delays,
		schedule(fn, ms) {
			timers.set(++id, fn);
			delays.push(ms);
			return id;
		},
		cancel(handle) {
			timers.delete(handle);
		},
		fire() {
			for (const [key, fn] of [...timers]) {
				timers.delete(key);
				fn();
			}
		},
	};
}

function rig(handler, timer = clock()) {
	const calls = [];
	const patches = [];
	const state = {
		data: { items: [], sessions: [], queue: [] },
		get(key) {
			return state.data[key];
		},
		set(key, value) {
			state.data[key] = value;
		},
		patch(values) {
			patches.push(values);
			Object.assign(state.data, values);
		},
		reset(items, at) {
			state.data.items = items;
			state.data.cursor = at;
		},
	};
	const controls = {
		poll: { cursorFor: () => 0, start: (id) => calls.push(["start", id]) },
		tabs: { add: () => {} },
	};
	const boot = createSessionBoot({
		ctx: { state },
		controls,
		history: { record: (id) => calls.push(["record", id]) },
		invoke: (name, args, options) =>
			Promise.resolve(handler(name, args, options)).then((answer) => {
				calls.push([name, args, options]);
				return answer;
			}),
		schedule: timer.schedule,
		cancel: timer.cancel,
	});
	return { boot, calls, patches, state, timer };
}

const answer = (name) => {
	if (name === "session.open") return { items: [], queue: [] };
	if (name === "poll") return { cursor: 0 };
	if (name === "session.list") return [{ id: "s1" }];
};

function parkedOpen() {
	let release;
	const gate = new Promise((done) => { release = done; });
	return { gate, release };
}test("a restore that answers after a switch writes nothing and never starts its poll", async () => {
	const { gate, release } = parkedOpen();
	const { boot, calls, state } = rig(async (name, args) => {
		if (name === "session.open" && args.id === "old") await gate;
		return answer(name);
	});
	const restoring = boot.restore((open) => open("old"));
	await tick();
	await boot.openSession("new");
	expect(state.data.activeId).toBe("new");
	release();
	await restoring;
	expect(state.data.activeId).toBe("new");
	expect(calls.filter(([name]) => name === "start")).toEqual([["start", "new"]]);
	expect(calls.filter(([name]) => name === "record")).toEqual([["record", "new"]]);
});

test("a restore asked for after an explicit switch is skipped outright", async () => {
	const { boot } = rig(answer);
	await boot.openSession("new");
	const ran = [];
	expect(await boot.restore(async () => ran.push("restore"))).toBe(false);
	expect(ran).toEqual([]);
});

test("a slow open loses to the newer one, whichever answers last", async () => {
	const { gate, release } = parkedOpen();
	const { boot, state } = rig(async (name, args) => {
		if (name === "session.open" && args.id === "a") await gate;
		return answer(name);
	});
	const first = boot.openSession("a");
	await tick();
	await boot.openSession("b");
	release();
	await first;
	expect(state.data.activeId).toBe("b");
});

test("expiry releases the queue, and the same open still applies when nothing newer claims", async () => {
	const timer = clock();
	const { gate: stuck, release: releaseOpen } = parkedOpen();
	const { boot, calls, patches, state } = rig(async (name, args) => {
		if (name === "session.open" && args.id === "old") await stuck;
		return answer(name);
	}, timer);
	const order = [];
	const gated = boot.gate((name) => order.push(name));
	const restoring = boot.restore((open) => open("old"));
	void gated("prompt.send", {});
	await tick();
	expect(order).toEqual([]); // the prompt is parked behind a bridge call that never answers
	expect(timer.delays).toEqual([HOLD_TIMEOUT_MS]); // the named deadline, not a magic number
	expect(patches).toEqual([]);

	timer.fire();
	await tick();
	expect(order).toEqual(["prompt.send"]); // the queue moved without the bridge answering
	expect(state.data.error).toBe(HOLD_TIMEOUT_LINE);
	expect(patches.filter((entry) => entry.error === HOLD_TIMEOUT_LINE)).toHaveLength(1);

	releaseOpen(); // the same open answers after its deadline
	await restoring;
	await tick();
	expect(state.data.activeId).toBe("old"); // nothing newer claimed, so it still applies
	expect(calls.filter(([name]) => name === "start")).toEqual([["start", "old"]]);
	expect(patches.filter((entry) => entry.error === HOLD_TIMEOUT_LINE)).toHaveLength(1);
});

test("a newer switch before the late open keeps that open retired", async () => {
	const timer = clock();
	const { gate: stuck, release: releaseOpen } = parkedOpen();
	const { boot, patches, state } = rig(async (name, args) => {
		if (name === "session.open" && args.id === "old") await stuck;
		return answer(name);
	}, timer);
	const restoring = boot.restore((open) => open("old"));
	await tick();
	timer.fire();
	await tick();
	await boot.openSession("new"); // a newer explicit switch claims the sequence
	releaseOpen();
	await restoring;
	await tick();
	expect(state.data.activeId).toBe("new"); // the late restore stays retired
	expect(patches.filter((entry) => entry.error === HOLD_TIMEOUT_LINE)).toHaveLength(1);
});

test("commands wait for the restore, then for a switch to finish opening", async () => {
	const { boot } = rig(answer);
	const order = [];
	let releaseSwitch;
	const switchGate = new Promise((resolve) => {
		releaseSwitch = resolve;
	});
	const gated = boot.gate(async (name) => {
		order.push(name);
		if (name === "session.select") await switchGate;
	});
	const restoring = boot.restore(() => new Promise(() => {})); // never settles
	void gated("prompt.send", {});
	await tick();
	expect(order).toEqual([]); // parked behind the restore
	const switching = gated("session.select", { id: "s1" });
	await tick();
	expect(order).toEqual(["session.select"]);
	void gated("prompt.send", {});
	await tick();
	expect(order).toEqual(["session.select"]); // the switch is still opening
	releaseSwitch();
	await switching;
	await tick();
	expect(order).toEqual(["session.select", "prompt.send", "prompt.send"]);
	boot.reset(); // a fresh boot releases whatever the last one left parked
	await gated("prompt.send", {});
	expect(order).toEqual(["session.select", "prompt.send", "prompt.send", "prompt.send"]);
	void restoring;
});
