// Font family and spellcheck persistence. Injected temp dir, fake keychain, no OS calls.
// Both defaults are absent keys, so an older file survives an unrelated save byte-identically.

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
	dir = mkdtempSync(join(tmpdir(), "perch-type-test-"));
	setDataDir(dir);
	secrets = new Map();
	setKeychain(fake);
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const file = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;

test("a legacy file sees Mono with spellcheck off and neither key is written", () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));
	expect(read().fontFamily).toBe("mono");
	expect(read().spellcheck).toBe(false);
	save({ theme: "light" });
	expect("fontFamily" in file()).toBe(false);
	expect("spellcheck" in file()).toBe(false);
});

test("System and spellcheck persist, survive an unrelated save, and default back by dropping the keys", () => {
	expect(save({ fontFamily: "system", spellcheck: true }).fontFamily).toBe("system");
	expect(save({ spellcheck: true }).spellcheck).toBe(true);
	expect(file().fontFamily).toBe("system");
	expect(file().spellcheck).toBe(true);
	expect(save({ theme: "light" }).fontFamily).toBe("system");
	expect(save({ theme: "dark" }).spellcheck).toBe(true);
	expect(save({ fontFamily: "mono", spellcheck: false }).fontFamily).toBe("mono");
	expect(save({ fontFamily: "mono" }).spellcheck).toBe(false);
	expect("fontFamily" in file()).toBe(false);
	expect("spellcheck" in file()).toBe(false);
});

test("a hand-edited font or spellcheck falls back to the defaults", () => {
	writeFileSync(settingsPath(), JSON.stringify({ fontFamily: "serif", spellcheck: "true" }));
	expect(read().fontFamily).toBe("mono");
	expect(read().spellcheck).toBe(false);
	save({ model: "m" });
	expect("fontFamily" in file()).toBe(false);
	expect("spellcheck" in file()).toBe(false);
});

test("only literal system and literal true are accepted, even from a hand-edited file", () => {
	writeFileSync(settingsPath(), JSON.stringify({ fontFamily: "system", spellcheck: true }));
	expect(read().fontFamily).toBe("system");
	expect(read().spellcheck).toBe(true);
	expect(save({ fontFamily: "SYSTEM", spellcheck: 1 }).fontFamily).toBe("mono");
	expect(save({ fontFamily: "mono", spellcheck: false }).spellcheck).toBe(false);
});
