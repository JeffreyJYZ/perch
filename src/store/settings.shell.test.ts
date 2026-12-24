// toolShell store tests: temp dir and fake keychain, no OS store touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type KeychainDriver,
	resetDataDir,
	resetKeychain,
	setDataDir,
	setKeychain,
	setSettingsNote,
} from "./index.ts";
import { fileExists, settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";
import { savedShellPath, shellPathOf } from "./settings-shell.ts";

let dir: string;
const stored = (): Record<string, unknown> =>
	fileExists(settingsPath()) ? JSON.parse(readFileSync(settingsPath(), "utf8")) : {};

const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set: () => {},
	delete: () => {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-shell-test-"));
	setDataDir(dir);
	setKeychain(fake);
	setSettingsNote(() => {});
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("sh is the default: no key is written and the path is /bin/sh", () => {
	expect(read().toolShell).toBe("sh");
	expect("toolShell" in stored()).toBe(false);
	expect(savedShellPath()).toBe("/bin/sh");
});

test("bash and zsh persist and build their absolute paths", () => {
	expect(save({ toolShell: "bash" }).toolShell).toBe("bash");
	expect(stored().toolShell).toBe("bash");
	expect(savedShellPath()).toBe("/bin/bash");
	expect(save({ toolShell: "zsh" }).toolShell).toBe("zsh");
	expect(savedShellPath()).toBe("/bin/zsh");
});

test("saving sh clears the key and restores /bin/sh", () => {
	save({ toolShell: "bash" });
	expect(save({ toolShell: "sh" }).toolShell).toBe("sh");
	expect("toolShell" in stored()).toBe(false);
	expect(savedShellPath()).toBe("/bin/sh");
});

test("an absent key carries the saved choice forward through an unrelated save", () => {
	save({ toolShell: "zsh" });
	expect(save({ theme: "light" }).toolShell).toBe("zsh");
	expect(stored().toolShell).toBe("zsh");
});

test("an unknown stored value falls back to /bin/sh", () => {
	writeFileSync(settingsPath(), `${JSON.stringify({ toolShell: "/usr/bin/fish" })}\n`);
	expect(shellPathOf("/usr/bin/fish")).toBe("/bin/sh");
	expect(savedShellPath()).toBe("/bin/sh");
	expect(read().toolShell).toBe("sh");
});

test("saving an unknown value clears the key instead of storing it", () => {
	save({ toolShell: "fish" });
	expect(read().toolShell).toBe("sh");
	expect("toolShell" in stored()).toBe(false);
});

test("an unreadable settings file resolves to /bin/sh", () => {
	writeFileSync(settingsPath(), "{ not json");
	expect(savedShellPath()).toBe("/bin/sh");
});
