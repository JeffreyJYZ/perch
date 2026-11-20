import { expect, test } from "bun:test";
import { make, all, find, textOf } from "./test-dom.js";
import { dueLabel, mount } from "./schedule.js";

function harness(initial) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	let entries = initial;
	const calls = [];
	const listeners = new Set();
	const ctx = {
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (name === "schedule" && args.op === "list") return { entries };
			if (name === "schedule" && args.op === "cancel") {
				entries = entries.filter((entry) => entry.id !== args.id);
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
		emit: (keys) => ctx.emit(keys),
		restore: () => { globalThis.document = previous; },
	};
}

const first = { id: "s1", session: "a", prompt: "check builds", dueAt: Date.now() + 120_000 };
const second = { id: "s2", session: "a", prompt: "write report", dueAt: Date.now() + 3_660_000 };

test("the panel draws one row per entry with its next due time and a cancel control", async () => {
	const h = harness([first, second]);
	let panel;
	try {
		panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		const rows = all(panel.element, "schedule-row");
		expect(rows.length).toBe(2);
		expect(all(panel.element, "schedule-cancel").length).toBe(2);
		expect(textOf(panel.element)).toContain("check builds");
		expect(textOf(panel.element)).toContain("in 1h");
		expect(find(rows[0], "schedule-cancel").getAttribute("data-schedule")).toBe("s1");
	} finally {
		panel?.stop();
		h.restore();
	}
});

test("cancel sends the backend command and the row disappears", async () => {
	const h = harness([first]);
	let panel;
	try {
		panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		find(panel.element, "schedule-cancel").click();
		await Bun.sleep(0);
		expect(
			h.calls.some(([name, args]) => name === "schedule" && args.op === "cancel" && args.id === "s1"),
		).toBe(true);
		expect(all(panel.element, "schedule-row").length).toBe(0);
		expect(panel.element.hidden).toBe(true);
	} finally {
		panel?.stop();
		h.restore();
	}
});

test("an empty schedule hides the panel until a refresh event arrives", async () => {
	const h = harness([]);
	let panel;
	try {
		panel = mount(make("div"), h.ctx);
		await Bun.sleep(0);
		expect(panel.element.hidden).toBe(true);
		h.ctx.invoke = async (name, args) => (args.op === "list" ? { entries: [second] } : {});
		h.emit(["schedule"]);
		await Bun.sleep(0);
		expect(panel.element.hidden).toBe(false);
		expect(textOf(panel.element)).toContain("write report");
	} finally {
		panel?.stop();
		h.restore();
	}
});

test("dueLabel names the smallest unit at the boundary", () => {
	expect(dueLabel({ dueAt: 30_000 }, 0)).toBe("due now");
	expect(dueLabel({ dueAt: 120_000 }, 0)).toBe("in 2m");
	expect(dueLabel({ dueAt: 7_200_000 }, 0)).toBe("in 2h");
	expect(dueLabel({ dueAt: 172_800_000 }, 0)).toBe("in 2d");
});
