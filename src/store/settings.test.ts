// Settings store tests: fake keychain, injected temp dir, no OS keychain touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	DEFAULT_SETTINGS,
	FONT_MAX,
	FONT_MIN,
	KEYCHAIN_ACCOUNT,
	KEYCHAIN_SERVICE,
	type KeychainDriver,
	resetDataDir,
	resetKeychain,
	setDataDir,
	setKeychain,
	setSettingsNote,
} from "./index.ts";
import { read, save } from "./settings.ts";
import { settingsPath } from "./paths.ts";

let dir: string;
let secrets: Map<string, string>;
let notes: string[];

const fake: KeychainDriver = {
	get(service, account) {
		const key = `${service}:${account}`;
		return secrets.has(key) ? { found: true, secret: secrets.get(key) } : { found: false };
	},
	set(service, account, secret) {
		secrets.set(`${service}:${account}`, secret);
	},
	delete(service, account) {
		secrets.delete(`${service}:${account}`);
	},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-settings-test-"));
	setDataDir(dir);
	secrets = new Map();
	notes = [];
	setKeychain(fake);
	setSettingsNote((text) => notes.push(text));
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("read returns defaults with no key stored", () => {
	const settings = read();
	expect(settings.baseUrl).toBe(DEFAULT_SETTINGS.baseUrl);
	expect(settings.model).toBe("");
	expect(settings.theme).toBe("dark");
	expect(settings.keyStored).toBe(false);
});

test("save writes only baseUrl/model/theme and reports the key via keychain", () => {
	const result = save({ baseUrl: "https://x/v1", model: "m1", theme: "light", apiKey: "sk-secret" });
	expect(result.keyStored).toBe(true);
	expect(secrets.get(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}`)).toBe("sk-secret");
	const text = readFileSync(settingsPath(), "utf8");
	expect(text).not.toContain("sk-secret");
	expect(Object.keys(JSON.parse(text)).sort()).toEqual(["baseUrl", "model", "theme"]);
});

test("read reports keyStored true without ever returning the key", () => {
	save({ apiKey: "sk-topsecret" });
	const settings = read();
	expect(settings.keyStored).toBe(true);
	expect(JSON.stringify(settings)).not.toContain("sk-topsecret");
	expect("secret" in settings).toBe(false);
	expect("apiKey" in settings).toBe(false);
});

test("a save without apiKey keeps the stored key", () => {
	save({ apiKey: "sk-keep" });
	const result = save({ model: "m2" });
	expect(result.keyStored).toBe(true);
	expect(secrets.get(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}`)).toBe("sk-keep");
});

test("an empty apiKey deletes the stored key", () => {
	save({ apiKey: "sk-gone" });
	const result = save({ apiKey: "" });
	expect(result.keyStored).toBe(false);
	expect(secrets.size).toBe(0);
});

test("a corrupt settings file falls back to defaults with one note", () => {
	writeFileSync(settingsPath(), "{not json", "utf8");
	const settings = read();
	expect(settings.baseUrl).toBe(DEFAULT_SETTINGS.baseUrl);
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("defaults loaded");
});

test("a JSON value that is not an object is treated as corrupt", () => {
	writeFileSync(settingsPath(), "42", "utf8");
	expect(read().model).toBe(DEFAULT_SETTINGS.model);
	expect(notes).toHaveLength(1);
});

test("an untouched save leaves the file byte-identical", () => {
	save({ baseUrl: "https://x/v1", model: "m1", theme: "dark" });
	const before = readFileSync(settingsPath(), "utf8");
	save({ baseUrl: "https://x/v1", model: "m1", theme: "dark" });
	expect(readFileSync(settingsPath(), "utf8")).toBe(before);
});

test("server is off by default, toggles, and survives an unrelated save", () => {
	expect(read().server).toBe(false);
	expect(save({ server: true }).server).toBe(true);
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).server).toBe(true);
	expect(save({ model: "m2" }).server).toBe(true);
	expect(save({ server: false }).server).toBe(false);
	expect("server" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});

test("font size is stored only when set and read back", () => {
	const size = (FONT_MIN + FONT_MAX) / 2;
	const saved = save({ fontSize: size });
	expect(saved.fontSize).toBe(size);
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).fontSize).toBe(size);
	expect(notes).toHaveLength(0);
});

test("an out-of-range size is clamped with a note and still saved", () => {
	const above = save({ fontSize: FONT_MAX + 9 });
	expect(above.fontSize).toBe(FONT_MAX);
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain(`drawn at ${FONT_MAX}`);
	save({ fontSize: FONT_MIN - 9 });
	expect(read().fontSize).toBe(FONT_MIN);
});

test("an empty size clears the key and returns to the default", () => {
	save({ fontSize: FONT_MAX });
	const cleared = save({ fontSize: "" });
	expect("fontSize" in cleared).toBe(false);
	expect(Object.keys(JSON.parse(readFileSync(settingsPath(), "utf8"))).sort()).toEqual([
		"baseUrl",
		"model",
		"theme",
	]);
});

test("a non-numeric size notes and uses the default", () => {
	const saved = save({ fontSize: "large" });
	expect("fontSize" in saved).toBe(false);
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("not a number");
});

test("a hand-edited out-of-range size is clamped on read", () => {
	save({ fontSize: FONT_MAX });
	writeFileSync(settingsPath(), JSON.stringify({ fontSize: FONT_MAX + 30 }), "utf8");
	expect(read().fontSize).toBe(FONT_MAX);
	expect(notes[0]).toContain(`drawn at ${FONT_MAX}`);
});

test("recentModels cap at three, newest first, with no repeats or non-strings", () => {
	save({ model: "m1", recentModels: ["a", "b", "c", "a", 7] });
	expect(read().recentModels).toEqual(["a", "b", "c"]);
	expect(save({ model: "m2", recentModels: ["c", "a", "d"] }).recentModels).toEqual(["c", "a", "d"]);
	expect(save({ model: "m3" }).recentModels).toEqual(["c", "a", "d"]);
});

test("favoriteModels survive an unrelated save and clear to an empty list", () => {
	save({ favoriteModels: ["a", "a", "b", 7] });
	expect(read().favoriteModels).toEqual(["a", "b"]);
	expect(save({ theme: "light" }).favoriteModels).toEqual(["a", "b"]);
	expect(save({ favoriteModels: [] }).favoriteModels).toEqual([]);
	expect("favoriteModels" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});
