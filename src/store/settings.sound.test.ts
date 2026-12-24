// Turn-sound settings persistence. Temp dir, fake keychain, no OS calls and no network.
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
	set(service, account, secret) {
		secrets.set(`${service}:${account}`, secret);
	},
	delete(service, account) {
		secrets.delete(`${service}:${account}`);
	},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-sound-settings-"));
	setDataDir(dir);
	secrets = new Map();
	setKeychain(fake);
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const stored = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;
const legacy = () =>
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));

test("a legacy file reads done off and failure on, and gains no keys on an unrelated save", () => {
	legacy();
	expect(read().soundOnDone).toBe(false);
	expect(read().soundOnFail).toBe(true);
	save({ theme: "light" });
	expect("soundOnDone" in stored()).toBe(false);
	expect("soundOnFail" in stored()).toBe(false);
	expect(read().soundOnDone).toBe(false);
	expect(read().soundOnFail).toBe(true);
});

test("a settings save round trips both booleans and survives an unrelated save", () => {
	legacy();
	const saved = save({ soundOnDone: true, soundOnFail: false });
	expect(saved.soundOnDone).toBe(true);
	expect(saved.soundOnFail).toBe(false);
	expect(stored().soundOnDone).toBe(true);
	expect(stored().soundOnFail).toBe(false);
	save({ model: "m2" });
	expect(read().soundOnDone).toBe(true);
	expect(read().soundOnFail).toBe(false);
});

test("turning both back to their defaults removes the keys again", () => {
	save({ soundOnDone: true, soundOnFail: false });
	save({ soundOnDone: false, soundOnFail: true });
	expect("soundOnDone" in stored()).toBe(false);
	expect("soundOnFail" in stored()).toBe(false);
	expect(read().soundOnDone).toBe(false);
	expect(read().soundOnFail).toBe(true);
});

test("a legacy file reads the approval-ask tone on and gains no key on an unrelated save", () => {
	legacy();
	expect(read().soundOnAsk).toBe(true);
	save({ theme: "light" });
	expect("soundOnAsk" in stored()).toBe(false);
	expect(read().soundOnAsk).toBe(true);
});

test("soundOnAsk round trips false and turning it back on removes the key", () => {
	legacy();
	const saved = save({ soundOnAsk: false });
	expect(saved.soundOnAsk).toBe(false);
	expect(stored().soundOnAsk).toBe(false);
	save({ model: "m2" });
	expect(read().soundOnAsk).toBe(false);
	save({ soundOnAsk: true });
	expect("soundOnAsk" in stored()).toBe(false);
	expect(read().soundOnAsk).toBe(true);
});
