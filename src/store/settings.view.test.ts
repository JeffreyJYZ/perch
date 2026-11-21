// Session-view persistence. Injected temp dir, fake keychain, no OS calls.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { KeychainDriver } from "./index.ts";
import {
	resetDataDir,
	resetKeychain,
	setDataDir,
	setKeychain,
	setSettingsNote,
} from "./index.ts";
import { settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";

let dir: string;
const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set() {},
	delete() {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-view-test-"));
	setDataDir(dir);
	setKeychain(fake);
	setSettingsNote(() => {});
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("the view defaults to all and is not written until set", () => {
	expect(read().sessionView).toBe("all");
	save({ model: "m1" });
	expect("sessionView" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});

test("the choice is saved and re-read", () => {
	expect(save({ sessionView: "recent" }).sessionView).toBe("recent");
	expect(read().sessionView).toBe("recent");
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).sessionView).toBe("recent");
	expect(save({ sessionView: "unread" }).sessionView).toBe("unread");
	expect(read().sessionView).toBe("unread");
});

test("an unrelated save keeps the stored view", () => {
	save({ sessionView: "unread" });
	expect(save({ model: "m2", theme: "light" }).sessionView).toBe("unread");
	expect(read().sessionView).toBe("unread");
});

test("resetting to all clears the key without disturbing other fields", () => {
	save({ sessionView: "unread", model: "m1" });
	const result = save({ sessionView: "all" });
	expect(result.sessionView).toBe("all");
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect("sessionView" in stored).toBe(false);
	expect(stored.model).toBe("m1");
});

test("an unknown stored view falls back to all on read", () => {
	writeFileSync(settingsPath(), JSON.stringify({ sessionView: "bogus" }), "utf8");
	expect(read().sessionView).toBe("all");
	expect(save({ sessionView: "bogus" }).sessionView).toBe("all");
});
