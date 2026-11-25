// The boot gate reads the run log only; no app, no bridge, no process to leak.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { waitForBoot } from "./boot-wait.ts";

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
