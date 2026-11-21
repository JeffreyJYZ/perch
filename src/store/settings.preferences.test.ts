// enabledModels and locale persistence. Injected temp dir, fake keychain, no OS calls.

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
	dir = mkdtempSync(join(tmpdir(), "perch-preferences-test-"));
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

const models = ["a/model", "b/model", "c/model"];
const visible = (all: string[], enabled: string[] | null) =>
	enabled === null ? all : all.filter((id) => enabled.includes(id));

test("a legacy settings file without enabledModels shows every model", () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "a/model", theme: "dark" }));
	const settings = read();
	expect(settings.enabledModels).toBeNull(); // null means every model is enabled
	expect(visible(models, settings.enabledModels)).toEqual(["a/model", "b/model", "c/model"]);
});

test("an older file gains no enabledModels key on an unrelated save", () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));
	save({ theme: "light" });
	expect("enabledModels" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
	expect(read().enabledModels).toBeNull();
});

test("a narrowed list persists, survives an unrelated save and clears with null", () => {
	expect(save({ enabledModels: ["a/model", "c/model"] }).enabledModels).toEqual(["a/model", "c/model"]);
	expect(read().enabledModels).toEqual(["a/model", "c/model"]);
	expect(save({ theme: "light" }).enabledModels).toEqual(["a/model", "c/model"]);
	expect(save({ enabledModels: null }).enabledModels).toBeNull();
	expect("enabledModels" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});

test("a hand-edited list drops bad ids and repeats, and an empty list stays empty", () => {
	writeFileSync(settingsPath(), JSON.stringify({ enabledModels: ["a/model", 7, "", "a/model", "b/model"] }));
	expect(read().enabledModels).toEqual(["a/model", "b/model"]);
	expect(save({ enabledModels: [] }).enabledModels).toEqual([]);
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).enabledModels).toEqual([]);
});

test("locale defaults to auto, persists a choice and clears back by writing nothing", () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));
	expect(read().locale).toBe("auto");
	expect(save({ locale: "ar" }).locale).toBe("ar");
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).locale).toBe("ar");
	expect(save({ model: "m2" }).locale).toBe("ar");
	expect(save({ locale: "auto" }).locale).toBe("auto");
	expect("locale" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});

test("an unknown locale in a hand-edited file falls back to auto", () => {
	writeFileSync(settingsPath(), JSON.stringify({ locale: "klingon" }));
	expect(read().locale).toBe("auto");
});
