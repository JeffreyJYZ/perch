// The capture-on-idle seam. The backend parks one path-bearing action; the page remembers it
// and fires the existing capture path once, on the first idle after a real running turn.
// No test writes a file: the fake bridge only records the host-readable `logging.write` line.
import { expect, test } from "bun:test";
import { rig } from "./state-tick.harness.js";

const arm = (id, path) => ({ id, action: "capture.on.idle", args: { path } });
const lines = (r) => r.logged.map(([, message]) => message);

test("the idle-capture action arms a path without capturing immediately", async () => {
	const r = rig({ pending: [arm("a1", "/tmp/idle.png")] });
	try {
		await r.tick();
		expect(lines(r)).toEqual([]);
		expect(r.commands).toEqual([]); // it is not routed through ctx.command
	} finally {
		r.restore();
	}
});

test("running then idle captures once; a later idle does nothing", async () => {
	const r = rig({ pending: [arm("a1", "/tmp/idle.png")] });
	try {
		await r.tick(); // armed while idle
		r.setTurn("running");
		await r.tick();
		r.setTurn("idle");
		await r.tick();
		expect(lines(r)).toEqual(["capture wrote /tmp/idle.png"]);
		await r.tick(); // no second capture on a later idle
		expect(lines(r)).toEqual(["capture wrote /tmp/idle.png"]);
	} finally {
		r.restore();
	}
});

test("an idle with no preceding running turn captures nothing", async () => {
	const r = rig({ pending: [arm("a1", "/tmp/idle.png")] });
	try {
		await r.tick();
		await r.tick();
		expect(lines(r)).toEqual([]);
	} finally {
		r.restore();
	}
});

test("an empty path arms nothing", async () => {
	const r = rig({ pending: [arm("a1", "")] });
	try {
		await r.tick();
		r.setTurn("running");
		await r.tick();
		r.setTurn("idle");
		await r.tick();
		expect(lines(r)).toEqual([]);
	} finally {
		r.restore();
	}
});

test("a failed capture on idle still ends in exactly one logging.write line", async () => {
	const r = rig({ pending: [arm("a1", "/tmp/idle.png")], writeError: "outside-scope" });
	try {
		await r.tick();
		r.setTurn("running");
		await r.tick();
		r.setTurn("idle");
		await r.tick();
		expect(lines(r)).toEqual(["capture failed: fs.writeBinary refused: outside-scope"]);
		expect(r.logged).toHaveLength(1);
	} finally {
		r.restore();
	}
});
