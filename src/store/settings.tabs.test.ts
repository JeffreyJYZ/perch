// Session tab layout mode persistence. Temp dir, fake keychain, no OS calls, no network.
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
	dir = mkdtempSync(join(tmpdir(), "perch-tabs-settings-"));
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

test("strip is the default: no stored key, and an unrelated save stays byte-identical", () => {
	legacy();
	const before = stored();
	expect(read().tabStrip).toBeUndefined();
	save({ model: "m" });
	expect(stored()).toEqual(before);
	expect("tabStrip" in stored()).toBe(false);
});

test("compact and hidden persist and survive an unrelated save", () => {
	legacy();
	save({ tabStrip: "compact" });
	expect(stored().tabStrip).toBe("compact");
	expect(read().tabStrip).toBe("compact");
	save({ theme: "light" });
	expect(read().tabStrip).toBe("compact");
	save({ tabStrip: "hidden" });
	expect(stored().tabStrip).toBe("hidden");
	expect(read().tabStrip).toBe("hidden");
});

test("changing to strip drops the key from the written patch", () => {
	legacy();
	save({ tabStrip: "compact" });
	save({}); // the strip control sends an empty save: no "strip" string, no tabStrip key
	expect("tabStrip" in stored()).toBe(false);
	expect(read().tabStrip).toBeUndefined();
});

test("an unknown stored mode reads as absent and the next save drops it", () => {
	legacy();
	writeFileSync(settingsPath(), JSON.stringify({ ...stored(), tabStrip: "bogus" }));
	expect(read().tabStrip).toBeUndefined();
	save({ model: "m" });
	expect("tabStrip" in stored()).toBe(false);
	expect(read().tabStrip).toBeUndefined();
});

test("a default save writes no tab key; a customised save writes exactly compact", () => {
	legacy();
	save({});
	expect(Object.keys(stored()).sort()).toEqual(["baseUrl", "model", "theme"]);
	save({ tabStrip: "compact" });
	expect(stored().tabStrip).toBe("compact");
});
