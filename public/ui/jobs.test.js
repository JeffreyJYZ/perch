import { expect, test } from "bun:test";
import { make, all, find, textOf } from "./test-dom.js";
import { mount } from "./jobs.js";

function harness(initial) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	let jobs = initial;
	const calls = [];
	const listeners = new Set();
	const ctx = {
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (name === "jobs" && args.op === "list") return { jobs };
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
		setJobs: (next) => { jobs = next; },
		restore: () => { globalThis.document = previous; },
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
