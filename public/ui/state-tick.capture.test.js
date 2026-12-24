// The capture branch of the ui-state tick. Every ending is a `logging.write` record, because the
// host's app.jsonl never sees a page `console.warn`. No test writes a file: the fake bridge only
// records the `fs.writeBinary` call, so nothing touches disk.
import { expect, test } from "bun:test";
import { rig } from "./state-tick.harness.js";

const capture = (id, path) => ({ id, action: "capture", args: { path } });
const lines = (r) => r.logged.map(([, message]) => message);

test("a successful capture logs the path it wrote", async () => {
	const r = rig({ pending: [capture("c1", "/tmp/shot.png")] });
	try {
		await r.tick();
		expect(lines(r)).toEqual(["capture wrote /tmp/shot.png"]);
		expect(r.logged[0][0]).toBe("info");
		expect(r.calls.map(([ns, cmd]) => `${ns}:${cmd}`)).toEqual([
			"window:label",
			"window:capture",
			"fs:writeBinary",
			"logging:write",
		]);
	} finally {
		r.restore();
	}
});

test("a refused fs.writeBinary logs the refusal text", async () => {
	const r = rig({
		pending: [capture("c1", "/tmp/shot.png")],
		writeError: "outside-scope: /tmp/shot.png",
	});
	try {
		await r.tick();
		expect(lines(r)).toEqual([
			"capture failed: fs.writeBinary refused: outside-scope: /tmp/shot.png",
		]);
		expect(r.logged[0][0]).toBe("warn");
	} finally {
		r.restore();
	}
});

test("a capture answer with no png logs that reason", async () => {
	const r = rig({ pending: [capture("c1", "/tmp/shot.png")], png: null });
	try {
		await r.tick();
		expect(lines(r)).toEqual(["capture failed: window.capture answered no png"]);
	} finally {
		r.restore();
	}
});

test("a refused window.capture logs the refusal text", async () => {
	const r = rig({ pending: [capture("c1", "/tmp/shot.png")], captureError: "forbidden" });
	try {
		await r.tick();
		expect(lines(r)).toEqual(["capture failed: window.capture refused: forbidden"]);
	} finally {
		r.restore();
	}
});

test("a capture with no path still leaves a host line", async () => {
	const r = rig({ pending: [{ id: "c1", action: "capture" }] });
	try {
		await r.tick();
		expect(lines(r)).toEqual(["capture failed: no path"]);
		expect(r.calls.map(([ns, cmd]) => `${ns}:${cmd}`)).toEqual(["logging:write"]);
	} finally {
		r.restore();
	}
});

test("a refused logging.write still echoes the capture line with its refusal", async () => {
	const r = rig({ pending: [capture("c1", "/tmp/shot.png")], logRefusal: "forbidden" });
	try {
		await r.tick();
		expect(r.warns).toEqual(["capture wrote /tmp/shot.png (log.write refused: forbidden)"]);
	} finally {
		r.restore();
	}
});
