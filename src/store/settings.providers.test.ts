// Provider/account store tests: fake keychain, injected temp dir, no OS keychain touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	DEFAULT_PROVIDER_NAME,
	KEYCHAIN_ACCOUNT,
	KEYCHAIN_SERVICE,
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
let gets: string[];
let sets: string[];

const fake: KeychainDriver = {
	get(service, account) {
		gets.push(account);
		const key = `${service}:${account}`;
		return secrets.has(key) ? { found: true, secret: secrets.get(key) } : { found: false };
	},
	set(service, account, secret) {
		sets.push(account);
		secrets.set(`${service}:${account}`, secret);
	},
	delete(service, account) {
		secrets.delete(`${service}:${account}`);
	},
};

const DEFAULT = { name: DEFAULT_PROVIDER_NAME, baseUrl: "https://legacy.test/v1" };
const WORK = { name: "Work", baseUrl: "https://work.test/v1" };

function legacyFile(): void {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: DEFAULT.baseUrl }));
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-providers-test-"));
	setDataDir(dir);
	secrets = new Map();
	gets = [];
	sets = [];
	setKeychain(fake);
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("a legacy settings file reads as one provider named Default with its key", () => {
	legacyFile();
	secrets.set(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}`, "sk-legacy");
	const settings = read();
	expect(settings.providers).toEqual([DEFAULT]);
	expect(settings.activeProvider).toBe(DEFAULT_PROVIDER_NAME);
	expect(settings.hasList).toBe(false);
	expect(settings.keyStored).toBe(true);
	expect(JSON.stringify(settings)).not.toContain("sk-legacy");
});

test("the legacy account is read when no provider list exists", () => {
	legacyFile();
	read();
	expect(gets).toContain(KEYCHAIN_ACCOUNT);
	expect(gets.every((account) => !account.startsWith(`${KEYCHAIN_ACCOUNT}:`))).toBe(true);
});

test("adding a second provider writes the list and switches the active one", () => {
	const view = save({ providers: [DEFAULT, WORK], activeProvider: WORK.name });
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect(stored.providers).toEqual([DEFAULT, WORK]);
	expect(stored.activeProvider).toBe(WORK.name);
	expect(stored.baseUrl).toBe(WORK.baseUrl);
	expect(view.hasList).toBe(true);
	expect(view.activeProvider).toBe(WORK.name);
	expect(view.baseUrl).toBe(WORK.baseUrl);
});

test("removing the last provider refuses before any write", () => {
	legacyFile();
	const before = readFileSync(settingsPath(), "utf8");
	expect(() => save({ providers: [] })).toThrow("providers needs at least one provider");
	expect(readFileSync(settingsPath(), "utf8")).toBe(before);
});

test("removing one of two leaves the other active", () => {
	save({ providers: [DEFAULT, WORK], activeProvider: WORK.name });
	const view = save({ providers: [DEFAULT], activeProvider: DEFAULT.name });
	expect(view.providers).toEqual([DEFAULT]);
	expect(view.baseUrl).toBe(DEFAULT.baseUrl);
});

test("switching changes the keychain account used for the next write", () => {
	save({ providers: [DEFAULT, WORK], activeProvider: DEFAULT.name });
	sets.length = 0;
	save({ apiKey: "sk-one" });
	expect(sets.at(-1)).toBe(`${KEYCHAIN_ACCOUNT}:${DEFAULT.name}`);
	save({ activeProvider: WORK.name });
	expect(read().baseUrl).toBe(WORK.baseUrl);
	save({ apiKey: "sk-two" });
	expect(sets.at(-1)).toBe(`${KEYCHAIN_ACCOUNT}:${WORK.name}`);
	expect(secrets.get(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}:${DEFAULT.name}`)).toBe("sk-one");
	expect(secrets.get(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}:${WORK.name}`)).toBe("sk-two");
});

test("a legacy key migrates to the first provider when a list first appears", () => {
	legacyFile();
	secrets.set(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}`, "sk-legacy");
	const view = save({ providers: [DEFAULT, WORK], activeProvider: WORK.name });
	expect(secrets.get(`${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}:${DEFAULT.name}`)).toBe("sk-legacy");
	expect(view.keyStored).toBe(false); // Work has its own key state
});

test("a plain save on a legacy file stays byte-identical and uses the legacy account", () => {
	save({ baseUrl: DEFAULT.baseUrl, apiKey: "sk-plain" });
	expect(sets.at(-1)).toBe(KEYCHAIN_ACCOUNT);
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect(Object.keys(stored).sort()).toEqual(["baseUrl", "model", "theme"]);
	expect("providers" in stored).toBe(false);
	expect("activeProvider" in stored).toBe(false);
});
