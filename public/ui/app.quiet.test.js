// The quiet path at the real boot seam: a refusing list command must stay in its own
// panel. No app launch, no cursor, no network.

import { expect, test } from "bun:test";
import { all } from "./test-dom.js";
import { harness, LIST_REFUSAL } from "./app.harness.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot, invoke } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

const session = { id: "s1", title: "One", model: "m", worktree: "w" };

test("quiet invoke returns undefined, reports the sentence and calls the bridge once", async () => {
	const h = harness({ failLists: true });
	try {
		const seen = [];
		const answer = await invoke("jobs", { op: "list" }, { quiet: true, onFailure: (s) => seen.push(s) });
		expect(answer).toBeUndefined();
		expect(seen).toEqual([`jobs refused: ${LIST_REFUSAL}`]);
		expect(h.calls.length).toBe(1);
	} finally {
		h.restore();
	}
});

test("ten failing polls draw one panel line each, no note and no banner", async () => {
	const h = harness({ failLists: true, sessions: [session] });
	try {
		await boot();
		await Bun.sleep(0);
		for (let i = 0; i < 10; i++) {
			for (const tick of h.timers) tick();
			await Bun.sleep(0);
		}
		const jobLines = all(h.nodes["jobs-host"], "jobs-error");
		const scheduleLines = all(h.nodes["schedule-host"], "jobs-error");
		expect(jobLines.length).toBe(1);
		expect(scheduleLines.length).toBe(1);
		expect(jobLines[0].textContent).toBe(`jobs refused: ${LIST_REFUSAL}`);
		expect(scheduleLines[0].textContent).toBe(`schedule refused: ${LIST_REFUSAL}`);
		expect(all(h.nodes.transcript, "tr-note").length).toBe(0);
		expect(h.nodes.banner.textContent).toBe("");
		const jobCalls = h.calls.filter(([, name, args]) => name === "jobs" && args?.op === "list");
		const scheduleCalls = h.calls.filter(([, name, args]) => name === "schedule" && args?.op === "list");
		expect(jobCalls.length).toBe(1); // the tick never retries after a refusal
		expect(scheduleCalls.length).toBe(1);
	} finally {
		h.restore();
	}
});
