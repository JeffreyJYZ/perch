// Approval settings: the same fake keychain + temp dir as settings.test.ts, no OS keychain.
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
import { settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";

let dir: string;
let notes: string[];
const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set() {},
	delete() {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-perms-test-"));
	setDataDir(dir);
	setKeychain(fake);
	notes = [];
	setSettingsNote((text) => notes.push(text));
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const stored = () => JSON.parse(readFileSync(settingsPath(), "utf8"));

test("permissions default to off with an empty list and no file key", () => {
	expect(read().permissions).toEqual({ autoApprove: "off", alwaysAllowed: [] });
	save({ baseUrl: "https://x/v1", model: "m", theme: "dark" });
	expect("permissions" in stored()).toBe(false);
	expect(notes).toHaveLength(0);
});

test("a saved mode and list round-trip and survive an unrelated save", () => {
	save({ permissions: { autoApprove: "readOnly", alwaysAllowed: ["bash", "write"] } });
	expect(read().permissions).toEqual({ autoApprove: "readOnly", alwaysAllowed: ["bash", "write"] });
	expect(stored().permissions.autoApprove).toBe("readOnly");
	save({ model: "m2" });
	expect(read().permissions).toEqual({ autoApprove: "readOnly", alwaysAllowed: ["bash", "write"] });
});

test("a bad mode falls back to off and the save says so in words", () => {
	const result = save({ permissions: { autoApprove: "yolo", alwaysAllowed: [] } });
	expect(result.permissions.autoApprove).toBe("off");
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("using off");
});

test("unknown tool names are dropped with a note; a hand-edited bad mode is noted on read", () => {
	save({ permissions: { autoApprove: "all", alwaysAllowed: ["bash", "bogus"] } });
	expect(read().permissions.alwaysAllowed).toEqual(["bash"]);
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("bogus");
	notes.length = 0;
	writeFileSync(settingsPath(), JSON.stringify({ permissions: { autoApprove: "bad" } }), "utf8");
	expect(read().permissions.autoApprove).toBe("off");
	expect(notes.some((note) => note.includes("using off"))).toBe(true);
});
