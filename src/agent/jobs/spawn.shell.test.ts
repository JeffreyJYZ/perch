// Background jobs use the same saved shell as foreground bash. Spawn is injected,
// so these cases record argv without starting a process.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, resetKeychain, setDataDir, setKeychain, setSettingsNote } from "../../store/index.ts";
import { settingsPath } from "../../store/paths.ts";
import { save } from "../../store/settings.ts";
import { JobRegistry } from "./registry.ts";
import { startJob, type JobSpawner } from "./spawn.ts";

let dir: string;
let seen: string[];
let registry: JobRegistry;

const recorder: JobSpawner = (argv) => {
	seen = argv;
	return { pid: 424_242, exited: Promise.resolve(0), signalCode: null };
};

const fakeKeychain = { get: () => ({ found: false }), set: () => {}, delete: () => {} };

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-job-shell-"));
	setDataDir(dir);
	setKeychain(fakeKeychain);
	setSettingsNote(() => {});
	seen = [];
	registry = new JobRegistry();
});
afterEach(() => {
	rmSync(registry.tempDir(), { recursive: true, force: true });
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("no stored key: the background argv starts with /bin/sh", async () => {
	const started = await startJob("echo hi", tmpdir(), registry, recorder);
	expect(started.ok).toBe(true);
	expect(seen[0]).toBe("/bin/sh");
	expect(seen[1]).toBe("-c");
});

test("a saved zsh makes the background argv start with /bin/zsh", async () => {
	save({ toolShell: "zsh" });
	const started = await startJob("echo hi", tmpdir(), registry, recorder);
	expect(started.ok).toBe(true);
	expect(seen[0]).toBe("/bin/zsh");
	expect(seen[1]).toBe("-c");
});

test("an unknown stored value still starts with /bin/sh", async () => {
	writeFileSync(settingsPath(), `${JSON.stringify({ toolShell: "/usr/bin/fish" })}\n`);
	const started = await startJob("echo hi", tmpdir(), registry, recorder);
	expect(started.ok).toBe(true);
	expect(seen[0]).toBe("/bin/sh");
});
