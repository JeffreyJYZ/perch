import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { labels, mount } from "./activity-chips.js";

function panel(text) {
	const host = make("div");
	const section = make("section");
	const head = make("div");
	head.className = "jobs-head";
	head.textContent = text;
	section.append(head);
	host.append(section);
	return { host, head };
}

function harness({ jobs = "Jobs", schedule = "Scheduled" } = {}) {
	const previousDocument = globalThis.document;
	const previousInterval = globalThis.setInterval;
	const previousClear = globalThis.clearInterval;
	const jobsPanel = panel(jobs);
	const schedulePanel = panel(schedule);
	globalThis.document = {
		createElement: make,
		head: make("head"),
		getElementById(id) {
			return {
				"jobs-host": jobsPanel.host,
				"schedule-host": schedulePanel.host,
			}[id] ?? null;
		},
	};
	globalThis.setInterval = () => ({ unref() {} });
	globalThis.clearInterval = () => {};
	const calls = [];
	const subs = new Set();
	const root = make("div");
	const ctx = {
		command: (name, args) => calls.push(["command", name, args]),
		invoke: async (name, args) => calls.push(["invoke", name, args]),
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		emit(keys) {
			for (const fn of [...subs]) fn(keys);
		},
	};
	return {
		root,
		ctx,
		calls,
		jobsHost: jobsPanel.host,
		scheduleHost: schedulePanel.host,
		emit: (keys) => ctx.emit(keys),
		setHeads: (j, s) => {
			jobsPanel.head.textContent = j;
			schedulePanel.head.textContent = s;
		},
		chipTexts: (chips) => all(chips.row, "activity-chip").map(textOf),
		restore() {
			globalThis.document = previousDocument;
			globalThis.setInterval = previousInterval;
			globalThis.clearInterval = previousClear;
		},
	};
}

test("labels pluralise jobs but not scheduled", () => {
	expect(labels(0, 0)).toEqual([]);
	expect(labels(1, 0)).toEqual(["1 job"]);
	expect(labels(2, 0)).toEqual(["2 jobs"]);
	expect(labels(1, 2)).toEqual(["1 job", "2 scheduled"]);
});

test("one running job draws `1 job`; a finished job draws nothing", () => {
	const h = harness({ jobs: "1 running" });
	try {
		const chips = mount(h.root, h.ctx);
		expect(h.chipTexts(chips)).toEqual(["1 job"]);
		expect(chips.row.hidden).toBe(false);
		h.setHeads("0 running", "0 scheduled");
		chips.refresh();
		expect(h.chipTexts(chips)).toEqual([]);
	} finally {
		h.restore();
	}
});

test("two schedules draw `2 scheduled`", () => {
	const h = harness({ schedule: "2 scheduled" });
	try {
		const chips = mount(h.root, h.ctx);
		expect(h.chipTexts(chips)).toEqual(["2 scheduled"]);
		expect(chips.row.hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("a chip click toggles the bottom dock once and never starts a turn", () => {
	const h = harness({ jobs: "1 running", schedule: "2 scheduled" });
	let toggles = 0;
	let hidden = false;
	Object.defineProperty(h.jobsHost, "hidden", {
		configurable: true,
		get: () => hidden,
		set(next) {
			hidden = next;
			toggles += 1;
		},
	});
	try {
		const chips = mount(h.root, h.ctx);
		expect(h.chipTexts(chips)).toEqual(["1 job", "2 scheduled"]);
		all(chips.row, "activity-chip")[0].click();
		expect(toggles).toBe(1);
		expect(h.jobsHost.hidden).toBe(true);
		expect(h.scheduleHost.hidden).toBe(true);
		all(chips.row, "activity-chip")[0].click();
		expect(toggles).toBe(2);
		expect(h.jobsHost.hidden).toBe(false);
		expect(h.calls).toEqual([]);
	} finally {
		h.restore();
	}
});

test("zero jobs and zero schedules draw no chips", () => {
	const h = harness();
	try {
		const chips = mount(h.root, h.ctx);
		expect(all(h.root, "activity-chip").length).toBe(0);
		expect(chips.row.hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("an event refresh that drops the last counts hides the row again", () => {
	const h = harness({ jobs: "1 running", schedule: "2 scheduled" });
	try {
		const chips = mount(h.root, h.ctx);
		expect(h.chipTexts(chips)).toEqual(["1 job", "2 scheduled"]);
		h.setHeads("0 running", "0 scheduled");
		h.emit(["items"]);
		expect(h.chipTexts(chips)).toEqual([]);
		expect(chips.row.hidden).toBe(true);
	} finally {
		h.restore();
	}
});
