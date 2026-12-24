import { expect, test } from "bun:test";
import { make, all, find, textOf } from "./test-dom.js";
import { mount } from "./jobs.js";

function harness(initial) {
	const previous = globalThis.document;
	const previousInterval = globalThis.setInterval;
	const previousClear = globalThis.clearInterval;
	globalThis.document = { createElement: make };
	const timers = [];
	globalThis.setInterval = (fn) => {
		timers.push(fn);
		return timers.length;
	};
	globalThis.clearInterval = () => {};
	let jobs = initial;
	let failing = false;
	const calls = [];
	const listeners = new Set();
	const ctx = {
		invoke: async (name, args, options) => {
			calls.push([name, args, options]);
			if (name === "jobs" && args.op === "list") {
				if (failing) {
					options?.onFailure?.("jobs refused: gate shut");
					return undefined;
				}
				return { jobs };
			}
			if (name === "jobs" && args.op === "kill") {
				jobs = jobs.map((job) => (job.id === args.id ? { ...job, running: false, exitCode: null } : job));
				return { ok: true };
			}
			return undefined;
		},
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of [...listeners]) fn(keys);
		},
	};
	return {
		ctx,
		calls,
		listeners,
		emit: (keys) => ctx.emit(keys),
		fail: (value) => {
			failing = value;
		},
		tick: () => {
			for (const fn of timers) fn();
		},
		setJobs: (next) => {
			jobs = next;
		},
		restore: () => {
			globalThis.document = previous;
			globalThis.setInterval = previousInterval;
			globalThis.clearInterval = previousClear;
		},
	};
}

const running = { id: "job-a", command: "make", startedAt: 1, running: true };
const done = { id: "job-b", command: "exit 7", startedAt: 2, running: false, exitCode: 7 };

test("mount draws one row per job and a stop control only on the running one", async () => {
	const h = harness([running, done]);
	try {
		const root = make("div");
		const panel = mount(root, h.ctx);
		await Bun.sleep(0);
		expect(all(panel.element, "job-row").length).toBe(2);
		const stops = all(panel.element, "job-stop");
		expect(stops.length).toBe(1);
		expect(stops[0].getAttribute("data-job")).toBe("job-a");
		expect(textOf(panel.element)).toContain("exit 7");
		expect(textOf(panel.element)).toContain("make");
		panel.stop();
	} finally {
		h.restore();
	}
});

test("stop sends the backend kill and the panel reads the new list", async () => {
	const h = harness([running]);
	try {
		const panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		find(panel.element, "job-stop").click();
		await Bun.sleep(0);
		expect(h.calls.some(([name, args]) => name === "jobs" && args.op === "kill" && args.id === "job-a")).toBe(true);
		expect(textOf(panel.element)).toContain("exit ?");
		panel.stop();
	} finally {
		h.restore();
	}
});

test("the dock head reads the running count and a row shows command plus ghost Stop", async () => {
	const h = harness([running, done]);
	try {
		const panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		expect(textOf(find(panel.element, "jobs-head"))).toBe("1 running");
		const row = find(panel.element, "job-row");
		expect(textOf(find(row, "job-label"))).toBe("make");
		expect(textOf(row)).not.toContain("job-a");
		expect(textOf(find(row, "job-stop"))).toBe("Stop");
		panel.stop();
	} finally {
		h.restore();
	}
});

test("an empty registry hides the panel; a transcript event refreshes it", async () => {
	const h = harness([]);
	try {
		const panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		expect(panel.element.hidden).toBe(true);
		h.setJobs([done]);
		h.emit(["items"]);
		await Bun.sleep(0);
		expect(panel.element.hidden).toBe(false);
		expect(textOf(panel.element)).toContain("exit 7");
		panel.stop();
	} finally {
		h.restore();
	}
});

test("ten failing polls draw one replaced line; the tick stops until an event", async () => {
	const h = harness([running]);
	try {
		const panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		h.fail(true);
		for (let i = 0; i < 10; i++) await panel.refresh();
		const lines = all(panel.element, "jobs-error");
		expect(lines.length).toBe(1);
		expect(lines[0].textContent).toBe("jobs refused: gate shut");
		expect(panel.element.hidden).toBe(false);
		const before = h.calls.length;
		for (let i = 0; i < 10; i++) h.tick();
		await Bun.sleep(0);
		expect(h.calls.length).toBe(before);
		panel.stop();
	} finally {
		h.restore();
	}
});

test("a healthy event clears the panel line, and a rejection never escapes refresh", async () => {
	const h = harness([running]);
	try {
		const panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		h.fail(true);
		await panel.refresh();
		expect(all(panel.element, "jobs-error").length).toBe(1);
		h.fail(false);
		h.emit(["items"]);
		await Bun.sleep(0);
		expect(all(panel.element, "jobs-error").length).toBe(0);
		h.ctx.invoke = async () => {
			throw new Error("boom");
		};
		await panel.refresh();
		expect(textOf(panel.element)).toContain("jobs refused: boom");
		panel.stop();
	} finally {
		h.restore();
	}
});
