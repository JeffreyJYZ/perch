// defaultWorktree store tests: temp dir and fake keychain, no OS store touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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

let dir: string;
const stored = (): Record<string, unknown> =>
	fileExists(settingsPath()) ? JSON.parse(readFileSync(settingsPath(), "utf8")) : {};

const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set: () => {},
	delete: () => {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-worktree-test-"));
	setDataDir(dir);
	setKeychain(fake);
	setSettingsNote(() => {});
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("no star by default and no key in an untouched file", () => {
	expect(read().defaultWorktree).toBe("");
	expect("defaultWorktree" in stored()).toBe(false);
});

test("the star writes the path, survives an unrelated save, and clearing removes it", () => {
	expect(save({ defaultWorktree: "/repo/main" }).defaultWorktree).toBe("/repo/main");
	expect(stored().defaultWorktree).toBe("/repo/main");
	expect(read().defaultWorktree).toBe("/repo/main");
	expect(save({ theme: "light" }).defaultWorktree).toBe("/repo/main");
	expect(save({ defaultWorktree: "" }).defaultWorktree).toBe("");
	expect("defaultWorktree" in stored()).toBe(false);
});

test("a non-string star clears rather than storing a bad value", () => {
	save({ defaultWorktree: "/repo/main" });
	expect(save({ defaultWorktree: 7 }).defaultWorktree).toBe("");
	expect("defaultWorktree" in stored()).toBe(false);
});
