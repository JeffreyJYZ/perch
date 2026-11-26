// The dev capture branch in isolation. A recording bridge proves the raise/clear order without
// a real window, and no test writes a file: `fs.writeBinary` is only recorded.
import { expect, test } from "bun:test";
import { createCaptureAction, IGNORE_OCCLUSION_REASON, RAISE_REASON } from "./capture-action.js";

const PATH = "/tmp/shot.png";
const PNG = "iVBORw0KGgo=";

function rig({ probe = true, answers = [PNG], writeError = null, captureError = null } = {}) {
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
	});
	return { calls, logged, warns, action, run: async () => action({ path: PATH, probe }) };
}

const verbs = (r) => r.calls.map(([ns, cmd]) => (typeof cmd === "string" ? `${ns}:${cmd}` : ns));
const lines = (r) => r.logged.map(([, message]) => message);

test("probe capture raises, captures, writes, then clears in that order", async () => {
	const r = rig();
	await r.run();
	expect(verbs(r)).toEqual([
		"window:setAlwaysOnTop",
		"window:capture",
		"fs:writeBinary",
		"window:setAlwaysOnTop",
	]);
	expect(r.calls[0][2]).toEqual({ label: "main", value: true });
	expect(r.calls[1][2]).toEqual({ label: "main", ignoreOcclusion: true, prime: true });
	expect(r.calls[3][2]).toEqual({ label: "main", value: false });
	expect(lines(r)).toEqual([IGNORE_OCCLUSION_REASON, `capture wrote ${PATH}`]);
});

test("a dev run without the probe flag never raises and sends no flag", async () => {
	const r = rig({ probe: false });
	await r.run();
	expect(verbs(r)).not.toContain("window:setAlwaysOnTop");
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

test("no png retries exactly once, re-raising first, and clears after the write", async () => {
	const r = rig({ answers: [null, PNG] });
	await r.run();
	expect(verbs(r)).toEqual([
		"window:setAlwaysOnTop",
		"window:capture",
		"window:setAlwaysOnTop",
		"window:capture",
		"fs:writeBinary",
		"window:setAlwaysOnTop",
	]);
	expect(r.calls.filter(([, cmd]) => cmd === "capture").map(([, , args]) => args)).toEqual([
		{ label: "main", ignoreOcclusion: true, prime: true },
		{ label: "main", ignoreOcclusion: true, prime: true },
	]);
	expect(lines(r)).toEqual([IGNORE_OCCLUSION_REASON, RAISE_REASON, `capture wrote ${PATH}`]);
});

test("no png on both attempts logs the reason once and still clears", async () => {
	const r = rig({ answers: [null, null] });
	await r.run();
	expect(r.calls.filter(([, cmd]) => cmd === "capture")).toHaveLength(2);
	expect(lines(r)).toEqual([
		IGNORE_OCCLUSION_REASON,
		RAISE_REASON,
		"capture failed: window.capture answered no png",
	]);
	expect(verbs(r).at(-1)).toBe("window:setAlwaysOnTop");
	expect(r.calls.at(-1)[2]).toEqual({ label: "main", value: false });
});

test("a refused capture and a refused write both end with a clear", async () => {
	const refused = rig({ captureError: "forbidden" });
	await refused.run();
	expect(lines(refused)).toEqual([
		IGNORE_OCCLUSION_REASON,
		"capture failed: window.capture refused: forbidden",
	]);
	expect(verbs(refused).at(-1)).toBe("window:setAlwaysOnTop");
	const write = rig({ writeError: "outside-scope: /tmp/shot.png" });
	await write.run();
	expect(lines(write)).toEqual([
		IGNORE_OCCLUSION_REASON,
		"capture failed: fs.writeBinary refused: outside-scope: /tmp/shot.png",
	]);
	expect(verbs(write).at(-1)).toBe("window:setAlwaysOnTop");
});

test("a refused clear logs its own reason without hiding the capture result", async () => {
	const calls = [];
	const logged = [];
	const action = createCaptureAction({
		crust: {
			invoke: async (ns, cmd, args) => {
				calls.push(`${ns}:${cmd}`);
				if (ns === "window" && cmd === "label") return { label: "main" };
				if (ns === "window" && cmd === "capture") return { png: PNG };
				if (ns === "window" && cmd === "setAlwaysOnTop" && args.value === false)
					throw new Error("forbidden");
				return { ok: true };
			},
		},
		ownLabel: async () => "main",
		logLine: async (level, message) => { logged.push([level, message]); },
		warn: () => {},
	});
	await action({ path: PATH, probe: true });
	expect(logged.map(([, message]) => message)).toEqual([
		IGNORE_OCCLUSION_REASON,
		`capture wrote ${PATH}`,
		"capture failed: setAlwaysOnTop clear refused: forbidden",
	]);
});
