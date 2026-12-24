// The dev capture branch in isolation. A recording bridge proves the capture/retry order without
// a real window, and no test writes a file: `fs.writeBinary` is only recorded.
import { expect, test } from "bun:test";
import { createCaptureAction, IGNORE_OCCLUSION_REASON, READY_MISSING, contentOf } from "./capture-action.js";

const PATH = "/tmp/shot.png";
const PNG = "iVBORw0KGgo=";

function rig({ probe = true, answers = [PNG], writeError = null, captureError = null, decode = undefined } = {}) {
	const calls = [];
	const logged = [];
	const warns = [];
	const remaining = [...answers];
	const crust = {
		invoke: async (ns, cmd, args) => {
			calls.push([ns, cmd, args]);
			if (ns === "window" && cmd === "label") return { label: "main" };
			if (ns === "window" && cmd === "capture") {
				if (captureError) throw new Error(captureError);
				return { png: remaining.shift() };
			}
			if (ns === "fs" && cmd === "writeBinary" && writeError) throw new Error(writeError);
			return { ok: true };
		},
	};
	const action = createCaptureAction({
		crust,
		ownLabel: async () => "main",
		logLine: async (level, message) => { logged.push([level, message]); },
		warn: (line) => warns.push(line),
		decode,
	});
	return { calls, logged, warns, action, run: async () => action({ path: PATH, probe }) };
}

const verbs = (r) => r.calls.map(([ns, cmd]) => (typeof cmd === "string" ? `${ns}:${cmd}` : ns));
const lines = (r) => r.logged.map(([, message]) => message);

test("probe capture carries the two harness flags and never raises", async () => {
	const r = rig();
	await r.run();
	expect(verbs(r)).toEqual(["window:capture", "fs:writeBinary"]);
	expect(r.calls[0][2]).toEqual({ label: "main", ignoreOcclusion: true, prime: true });
	expect(lines(r)).toEqual([IGNORE_OCCLUSION_REASON, `capture wrote ${PATH}`]);
});

test("a dev run without the probe flag sends no flag", async () => {
	const r = rig({ probe: false });
	await r.run();
	expect(verbs(r)).toEqual(["window:capture", "fs:writeBinary"]);
	expect(r.calls[0][2]).toEqual({ label: "main" });
	expect(lines(r)).toEqual([`capture wrote ${PATH}`]);
});

test("a bundle marker forces the plain capture call", async () => {
	// captureProbe() refuses to arm under a bundle marker, so the page always sees probe: false.
	const r = rig({ probe: false });
	await r.run();
	expect(r.calls[0][2]).toEqual({ label: "main" });
	expect(lines(r)).not.toContain(IGNORE_OCCLUSION_REASON);
});

test("no png retries exactly once with the same arguments", async () => {
	const r = rig({ answers: [null, PNG] });
	await r.run();
	expect(verbs(r)).toEqual(["window:capture", "window:capture", "fs:writeBinary"]);
	expect(r.calls.filter(([, cmd]) => cmd === "capture").map(([, , args]) => args)).toEqual([
		{ label: "main", ignoreOcclusion: true, prime: true },
		{ label: "main", ignoreOcclusion: true, prime: true },
	]);
	expect(lines(r)).toEqual([IGNORE_OCCLUSION_REASON, `capture wrote ${PATH}`]);
});

test("no png on both attempts logs the reason and writes nothing", async () => {
	const r = rig({ answers: [null, null] });
	await r.run();
	expect(r.calls.filter(([, cmd]) => cmd === "capture")).toHaveLength(2);
	expect(lines(r)).toEqual([
		IGNORE_OCCLUSION_REASON,
		"capture failed: window.capture answered no png",
	]);
	expect(verbs(r)).not.toContain("fs:writeBinary");
});

test("a refused capture and a refused write name their stage", async () => {
	const refused = rig({ captureError: "forbidden" });
	await refused.run();
	expect(lines(refused)).toEqual([
		IGNORE_OCCLUSION_REASON,
		"capture failed: window.capture refused: forbidden",
	]);
	const write = rig({ writeError: "outside-scope: /tmp/shot.png" });
	await write.run();
	expect(lines(write)).toEqual([
		IGNORE_OCCLUSION_REASON,
		"capture failed: fs.writeBinary refused: outside-scope: /tmp/shot.png",
	]);
});

test("a missing bridge, path or label warns without calling anything", async () => {
	const calls = [];
	const warns = [];
	const action = createCaptureAction({
		crust: undefined,
		ownLabel: async () => "main",
		logLine: async () => {},
		warn: (line) => warns.push(line),
	});
	await action({ path: PATH, probe: true });
	expect(calls).toEqual([]);
	expect(warns).toEqual(["capture failed: no crust bridge"]);
});

test("a declared ready selector waits for the async pane before capturing", async () => {
	const calls = [];
	let polls = 0;
	const action = createCaptureAction({
		crust: { invoke: async (ns, cmd) => { calls.push(`${ns}:${cmd}`); return { png: PNG }; } },
		ownLabel: async () => "main",
		logLine: async () => {},
		warn: () => {},
		decode: async () => null,
		doc: { querySelector: () => polls >= 3 ? {} : null },
		sleep: async () => { polls += 1; },
	});
	await action({ path: PATH, probe: false, ready: "#review-pane .rp-file" });
	expect(polls).toBe(4); // three polls plus one paint turn
	expect(calls).toEqual(["window:capture", "fs:writeBinary"]);
});

test("a declared ready selector that never appears fails by name and writes no frame", async () => {
	const calls = [];
	const logged = [];
	let polls = 0;
	const action = createCaptureAction({
		crust: { invoke: async () => ({ png: PNG }) },
		ownLabel: async () => "main",
		logLine: async (_level, message) => { logged.push(message); },
		warn: () => {},
		decode: async () => null,
		doc: { querySelector: () => null },
		sleep: async () => { polls += 1; },
		now: () => polls * 100, // fake clock: throttled timers must not stretch the budget
	});
	await action({ path: PATH, probe: false, ready: "#never-painted .row" });
	expect(polls).toBe(80); // 8s wall-clock budget at 100ms polls, never an unbounded wait
	expect(logged).toEqual([`${READY_MISSING} #never-painted .row`]);
	expect(calls).toEqual([]); // no capture, no write, no empty frame
});

test("contentOf: one colour is flat", () => {
	const pixels = new Uint8Array([10, 20, 30, 255, 10, 20, 30, 255]);
	const r = contentOf(pixels, 2, 1);
	expect(r.colours).toBe(1);
	expect(r.differing).toBe(0);
});

test("contentOf: two colours pass", () => {
	const pixels = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255]);
	const r = contentOf(pixels, 2, 1);
	expect(r.colours).toBe(2);
	expect(r.differing).toBe(1);
});

test("a flat picture fails before writing and names the line", async () => {
	const r = rig({
		answers: [PNG, PNG],
		probe: true,
		decode: async () => ({ pixels: new Uint8Array([7, 7, 7, 255, 7, 7, 7, 255]), width: 2, height: 1 }),
	});
	await r.run();
	expect(verbs(r).filter((v) => v === "window:capture")).toHaveLength(2);
	expect(lines(r)).toContain("capture failed: flat picture (1 colours, 0 differing pixels)");
	expect(verbs(r)).not.toContain("fs:writeBinary");
});

test("a thrown decode is reported by name", async () => {
	const r = rig({
		probe: true,
		decode: async () => { throw new Error("bitmap boom"); },
	});
	await r.run();
	expect(lines(r)).toContain("capture failed: decode failed: bitmap boom");
	expect(verbs(r)).not.toContain("fs:writeBinary");
});