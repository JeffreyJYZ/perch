// Rail order persistence. Temp dir, fake keychain, no OS calls and no network.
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
} from "./index.ts";
import { settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";

let dir: string;
let secrets: Map<string, string>;
const fake: KeychainDriver = {
	get(service, account) {
		const key = `${service}:${account}`;
		return secrets.has(key) ? { found: true, secret: secrets.get(key) } : { found: false };
	},
	set(service, account, secret) { secrets.set(`${service}:${account}`, secret); },
	delete(service, account) { secrets.delete(`${service}:${account}`); },
};
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-rails-settings-"));
	setDataDir(dir);
	secrets = new Map();
	setKeychain(fake);
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const stored = (): Record<string, unknown> => JSON.parse(readFileSync(settingsPath(), "utf8"));
const legacy = () =>
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));

test("an absent order renders the default and an unrelated save stays byte-identical", () => {
	legacy();
	const before = stored();
	expect(read().railTabs).toEqual(["sessions", "files", "sources"]);
	save({ model: "m" });
	expect(stored()).toEqual(before);
	expect("railTabs" in stored()).toBe(false);
});

test("hiding Files persists [sessions, sources] and survives an unrelated save", () => {
	legacy();
	save({ railTabs: ["sessions", "sources"] });
	expect(read().railTabs).toEqual(["sessions", "sources"]);
	expect(stored().railTabs).toEqual(["sessions", "sources"]);
	save({ theme: "light" });
	expect(read().railTabs).toEqual(["sessions", "sources"]);
});

test("reordering persists [sources, sessions, files] and restoring the default drops the key", () => {
	legacy();
	save({ railTabs: ["sources", "sessions", "files"] });
	expect(stored().railTabs).toEqual(["sources", "sessions", "files"]);
	expect(read().railTabs).toEqual(["sources", "sessions", "files"]);
	save({ railTabs: ["sessions", "files", "sources"] });
	expect("railTabs" in stored()).toBe(false);
	expect(read().railTabs).toEqual(["sessions", "files", "sources"]);
});

test("a settings file with an unknown id drops it on read and on the next save", () => {
	legacy();
	writeFileSync(settingsPath(), JSON.stringify({ ...stored(), railTabs: ["sessions", "bogus", "sources"] }));
	expect(read().railTabs).toEqual(["sessions", "sources"]);
	save({ model: "m" });
	expect(stored().railTabs).toEqual(["sessions", "sources"]);
});

test("Sessions is anchored even when a hand-edited file omits it", () => {
	legacy();
	writeFileSync(settingsPath(), JSON.stringify({ ...stored(), railTabs: ["files", "sources"] }));
	expect(read().railTabs).toEqual(["sessions", "files", "sources"]);
});

test("reduceMotion is off when absent, written only when true, and dropped when turned off", () => {
	legacy();
	expect(read().reduceMotion).toBe(false);
	save({ model: "m" });
	expect("reduceMotion" in stored()).toBe(false);
	save({ reduceMotion: true });
	expect(read().reduceMotion).toBe(true);
	expect(stored().reduceMotion).toBe(true);
	save({ theme: "light" });
	expect(read().reduceMotion).toBe(true);
	save({ reduceMotion: false });
	expect("reduceMotion" in stored()).toBe(false);
	expect(read().reduceMotion).toBe(false);
});

test("a default save writes neither key; a customised save writes exactly both", () => {
	legacy();
	save({ railTabs: ["sessions", "files", "sources"], reduceMotion: false });
	expect(Object.keys(stored()).sort()).toEqual(["baseUrl", "model", "theme"]);
	save({ railTabs: ["sources", "sessions", "files"], reduceMotion: true });
	expect(stored().railTabs).toEqual(["sources", "sessions", "files"]);
	expect(stored().reduceMotion).toBe(true);
});
