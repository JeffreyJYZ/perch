// The bash tool's shell comes from settings on every call; no process is spawned here.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, resetKeychain, setDataDir, setKeychain, setSettingsNote } from "../../store/index.ts";
import { save } from "../../store/settings.ts";
import { savedShellPath, shellPathOf } from "../../store/settings-shell.ts";
import { commandArgv } from "./bash-run.ts";

let dir: string;
const fake = { get: () => ({ found: false }), set: () => {}, delete: () => {} };

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-shell-argv-"));
	setDataDir(dir);
	setKeychain(fake);
	setSettingsNote(() => {});
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("the default runs the command under /bin/sh", () => {
	expect(commandArgv("echo hi", shellPathOf(undefined), false)).toEqual([
		"/bin/sh", "-c", "{\necho hi\n} 2>&1",
	]);
});

test("bash and zsh build their absolute paths", () => {
	expect(shellPathOf("bash")).toBe("/bin/bash");
	expect(commandArgv("echo hi", shellPathOf("bash"), false)[0]).toBe("/bin/bash");
	expect(shellPathOf("zsh")).toBe("/bin/zsh");
	expect(commandArgv("echo hi", shellPathOf("zsh"), false)[0]).toBe("/bin/zsh");
});

test("an unknown value falls back to /bin/sh", () => {
	expect(shellPathOf("/usr/bin/fish")).toBe("/bin/sh");
	expect(commandArgv("echo hi", shellPathOf("/usr/bin/fish"), false)[0]).toBe("/bin/sh");
});

test("a saved change reaches the next tool call without a restart", () => {
	expect(commandArgv("echo hi", savedShellPath(), false)[0]).toBe("/bin/sh");
	save({ toolShell: "bash" });
	expect(commandArgv("echo hi", savedShellPath(), false)[0]).toBe("/bin/bash");
	save({ toolShell: "zsh" });
	expect(commandArgv("echo hi", savedShellPath(), false)[0]).toBe("/bin/zsh");
});
