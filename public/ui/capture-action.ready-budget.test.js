// The per-surface readiness budget is the only way a slow state can extend the capture gate.
// A fake clock and a never-painted selector measure the budget without any real waiting.
import { expect, test } from "bun:test";
import { createCaptureAction, READY_MISSING } from "./capture-action.js";

const PATH = "/tmp/shot.png";
const PNG = "iVBORw0KGgo=";

function rig() {
	const calls = [];
	const logged = [];
	let polls = 0;
	const action = createCaptureAction({
		crust: { invoke: async (ns, cmd) => { calls.push(`${ns}:${cmd}`); return { png: PNG }; } },
		ownLabel: async () => "main",
		logLine: async (_level, message) => { logged.push(message); },
		warn: () => {},
		decode: async () => null,
		doc: { querySelector: () => null },
		sleep: async () => { polls += 1; },
		now: () => polls * 100,
	});
	return { calls, logged, action, polls: () => polls };
}

test("a declared per-surface budget extends the ready wait beyond 8s", async () => {
	const r = rig();
	await r.action({ path: PATH, probe: false, ready: ".never", readyBudgetMs: 20000 });
	expect(r.polls()).toBe(200); // 20s at 100ms polls, not the 8s default
	expect(r.logged).toEqual([`${READY_MISSING} .never`]);
	expect(r.calls).toEqual([]);
});

test("an invalid per-surface budget keeps the 8s default", async () => {
	const r = rig();
	await r.action({ path: PATH, probe: false, ready: ".never", readyBudgetMs: -1 });
	expect(r.polls()).toBe(80);
});
