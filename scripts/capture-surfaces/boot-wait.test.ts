// The boot gate reads the run log only; no app, no bridge, no process to leak.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { convergenceFailure, requiredDispatches, waitForBoot } from "./boot-wait.ts";

function logFile(): { path: string; write: (text: string) => void; done: () => void } {
	const dir = mkdtempSync(join(tmpdir(), "wave108-boot-"));
	const path = join(dir, "run.log");
	writeFileSync(path, "");
	return {
		path,
		write: (text) => writeFileSync(path, text),
		done: () => rmSync(dir, { recursive: true, force: true }),
	};
}

test("a page error aborts before the 8 s deadline and keeps the exact log line", async () => {
	const log = logFile();
	try {
		log.write("INFO app app.ready ready with 1 window\nERROR page page.error boom at app.js:42\n");
		const result = await waitForBoot(log.path, 500);
		expect(result.state).toBe(false);
		expect(result.error).toContain("ERROR page page.error boom at app.js:42");
	} finally {
		log.done();
	}
});

test("an app-reported boot error aborts with its stack", async () => {
	const log = logFile();
	try {
		log.write('ERROR plugin log.write page.error boot TypeError: boom STACK ensureSheet@/ui/a.js:34:32\n');
		const result = await waitForBoot(log.path, 500);
		expect(result.state).toBe(false);
		expect(result.error).toContain("ensureSheet@/ui/a.js:34:32");
	} finally {
		log.done();
	}
});

test("a dispatched ui.state is the success ending", async () => {
	const log = logFile();
	try {
		log.write("INFO app app.log capture parked\nINFO app app.log dispatch ui.state ok\n");
		const result = await waitForBoot(log.path, 500);
		expect(result).toEqual({ state: true, error: "" });
	} finally {
		log.done();
	}
});

test("a missing ui.state is a named timeout, not an empty error", async () => {
	const log = logFile();
	try {
		const result = await waitForBoot(log.path, 120);
		expect(result).toEqual({ state: false, error: "boot timeout: ui.state not dispatched within 120ms" });
	} finally {
		log.done();
	}
});

test("tabs requires two new sessions and two opens before boot succeeds", () => {
	expect(requiredDispatches(["session.new", "session.new"], undefined)).toEqual([
		{ action: "session.new", count: 2 },
		{ action: "session.open", count: 2 },
	]);
	expect(requiredDispatches([], "transcript")).toEqual([{ action: "session.open", count: 1 }]);
});

test("the first of two session.new lines is not a converged boot", async () => {
	const log = logFile();
	try {
		log.write("INFO app app.log dispatch ui.state ok\nINFO app app.log dispatch session.new ok\n");
		const required = requiredDispatches(["session.new", "session.new"], undefined);
		const result = await waitForBoot(log.path, 200, 50, required);
		expect(result.state).toBe(false);
		expect(result.error).toContain("missing dispatch session.new 1/2");
		log.write("INFO app app.log dispatch ui.state ok\nINFO app app.log dispatch session.new ok\nINFO app app.log dispatch session.new ok\nINFO app app.log dispatch session.open ok\nINFO app app.log dispatch session.open ok\n");
		expect(await waitForBoot(log.path, 200, 50, required)).toEqual({ state: true, error: "" });
	} finally {
		log.done();
	}
});

test("a frame written before the second session is rejected", () => {
	const lines = [
		"INFO app app.log dispatch session.new ok",
		"INFO plugin log.write capture wrote /tmp/tabs.png",
		"INFO app app.log dispatch session.new ok",
	];
	const required = [{ action: "session.new", count: 2 }];
	expect(convergenceFailure(lines.join("\n"), required)).toContain("session.new");
	expect(
		convergenceFailure(
			["INFO app app.log dispatch session.new ok", "INFO app app.log dispatch session.new ok", lines[1]!].join("\n"),
			required,
		),
	).toBe("");
});
