// Wave 66 — the dock is closed by default. The chip and mod+j share one toggle;
// rows and counts still update behind a closed dock. No app launch, no network.
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { mount as mountJobs, toggleDock } from "./jobs.js";
import { mount as mountSchedule } from "./schedule.js";
import { mount as mountChips } from "./activity-chips.js";

const running = { id: "a", command: "make", startedAt: 1, running: true };
const second = { id: "b", command: "bun test", startedAt: 2, running: true };
const entry = { id: "s1", session: "x", prompt: "digest", dueAt: Date.now() + 120_000 };

function dock({ jobs = [], entries = [] } = {}) {
	const prevDoc = globalThis.document;
	const prevSet = globalThis.setInterval;
	const prevClear = globalThis.clearInterval;
	const jobsHost = make("div");
	const scheduleHost = make("div");
	globalThis.document = {
		createElement: make,
		head: make("head"),
		getElementById(id) {
			return { "jobs-host": jobsHost, "schedule-host": scheduleHost }[id] ?? null;
		},
	};
	globalThis.setInterval = () => ({ unref() {} });
	globalThis.clearInterval = () => {};
	let jobList = jobs;
	let scheduleEntries = entries;
	const listeners = new Set();
	const ctx = {
		invoke: async (name, args) => {
			if (name === "jobs" && args.op === "list") return { jobs: jobList };
			if (name === "schedule" && args.op === "list") return { entries: scheduleEntries };
			return undefined;
		},
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
	const jobsPanel = mountJobs(jobsHost, ctx);
	const schedulePanel = mountSchedule(scheduleHost, ctx);
	const chips = mountChips(make("div"), ctx);
	const chip = () => all(chips.row, "activity-chip")[0];
	return {
		jobsHost,
		scheduleHost,
		jobsPanel,
		schedulePanel,
		chipTexts: () => all(chips.row, "activity-chip").map(textOf),
		clickChip: () => chip().click(),
		refreshChips: () => chips.refresh(),
		setJobs(next) {
			jobList = next;
			for (const fn of [...listeners]) fn(["jobs"]);
		},
		addJob(job) {
			jobList = [...jobList, job];
			for (const fn of [...listeners]) fn(["jobs"]);
		},
		settle: async () => {
			await Bun.sleep(0); // let the panel's invoke resolve and draw its head
			chips.refresh(); // the 1.5s tick the harness stubs out
		},
		restore() {
			globalThis.document = prevDoc;
			globalThis.setInterval = prevSet;
			globalThis.clearInterval = prevClear;
		},
	};
}

test("the dock is closed at mount while the chip still reads 1 job", async () => {
	const h = dock({ jobs: [running] });
	try {
		await h.settle();
		expect(h.jobsHost.hidden).toBe(true);
		expect(h.scheduleHost.hidden).toBe(true);
		expect(h.chipTexts()).toEqual(["1 job"]);
		expect(all(h.jobsPanel.element, "job-row").length).toBe(1);
	} finally {
		h.restore();
	}
});

test("the chip opens both hosts and closes them on a second press", async () => {
	const h = dock({ jobs: [running], entries: [entry] });
	try {
		await h.settle();
		expect(h.chipTexts()).toEqual(["1 job", "1 scheduled"]);
		h.clickChip();
		expect(h.jobsHost.hidden).toBe(false);
		expect(h.scheduleHost.hidden).toBe(false);
		h.clickChip();
		expect(h.jobsHost.hidden).toBe(true);
		expect(h.scheduleHost.hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("a job arriving while closed leaves the dock closed and updates the count", async () => {
	const h = dock({ jobs: [running] });
	try {
		await h.settle();
		expect(h.jobsHost.hidden).toBe(true); // a job arriving while closed leaves it closed
		h.addJob(second);
		await h.settle();
		expect(h.jobsHost.hidden).toBe(true); // a job arriving while closed leaves it closed
		expect(h.scheduleHost.hidden).toBe(true);
		h.refreshChips();
		expect(h.chipTexts()).toEqual(["2 jobs"]);
	} finally {
		h.restore();
	}
});

test("a job finishing while closed leaves the dock closed", async () => {
	const h = dock({ jobs: [running] });
	try {
		await h.settle();
		expect(h.jobsHost.hidden).toBe(true);
		h.setJobs([]);
		await h.settle();
		expect(h.jobsHost.hidden).toBe(true);
		expect(h.scheduleHost.hidden).toBe(true);
		expect(h.chipTexts()).toEqual([]);
	} finally {
		h.restore();
	}
});

test("closing and reopening keeps every row and its order", async () => {
	const h = dock({ jobs: [running, second] });
	try {
		await h.settle();
		const rows = all(h.jobsPanel.element, "job-row");
		expect(rows.length).toBe(2);
		expect(textOf(rows[0])).toContain("make");
		expect(textOf(rows[1])).toContain("bun test");
		h.clickChip(); // open
		h.clickChip(); // close
		h.clickChip(); // open again
		const after = all(h.jobsPanel.element, "job-row");
		expect(after.length).toBe(2);
		expect(after[0]).toBe(rows[0]);
		expect(after[1]).toBe(rows[1]);
	} finally {
		h.restore();
	}
});

test("toggleDock mirrors the single state on controls", () => {
	const controls = { jobsHost: make("div"), scheduleHost: make("div") };
	toggleDock(controls);
	expect(controls.dockOpen).toBe(false);
	expect(controls.jobsHost.hidden).toBe(true);
	toggleDock(controls);
	expect(controls.dockOpen).toBe(true);
	expect(controls.jobsHost.hidden).toBe(false);
	expect(controls.scheduleHost.hidden).toBe(false);
});
