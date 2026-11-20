// Settings store tests: fake keychain, injected temp dir, no OS keychain touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	DEFAULT_SETTINGS,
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
