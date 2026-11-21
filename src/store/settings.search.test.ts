// Search endpoint settings: temp dir and fake keychain; no OS keychain, no network.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	configure,
	type KeychainDriver,
	resetDataDir,
	resetKeychain,
	setSettingsNote,
} from "./index.ts";
import { settingsPath } from "./paths.ts";
import { read, save, savedSearchEndpoint } from "./settings.ts";

let dir: string;
const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set: () => {},
	delete: () => {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-search-settings-"));
	configure({ dataDir: dir, keychain: fake, note: () => {} });
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	setSettingsNote(() => {});
	rmSync(dir, { recursive: true, force: true });
});

const stored = (): Record<string, unknown> => JSON.parse(readFileSync(settingsPath(), "utf8"));

test("searchEndpoint defaults to empty and stays out of a fresh file", () => {
	expect(read().searchEndpoint).toBe("");
	expect(savedSearchEndpoint()).toBe("");
	save({ baseUrl: "https://x.test/v1" });
	expect("searchEndpoint" in stored()).toBe(false);
});

test("a saved http(s) URL is written, read back and seen by the per-call reader", () => {
	const endpoint = "https://search.test/api";
	expect(save({ searchEndpoint: endpoint }).searchEndpoint).toBe(endpoint);
	expect(stored().searchEndpoint).toBe(endpoint);
	expect(savedSearchEndpoint()).toBe(endpoint);
});

test("a non-URL is refused with the exact sentence and the file is untouched", () => {
	save({ searchEndpoint: "https://good.test/api" });
	const before = readFileSync(settingsPath(), "utf8");
	for (const bad of ["file:///etc/passwd", "javascript:alert(1)", 42, "search.test/api"]) {
		expect(() => save({ searchEndpoint: bad })).toThrow("searchEndpoint must be an http(s) URL");
	}
	expect(readFileSync(settingsPath(), "utf8")).toBe(before);
});

test("clearing the endpoint drops the key so the built-in default applies", () => {
	save({ searchEndpoint: "https://search.test/api" });
	expect(save({ searchEndpoint: "" }).searchEndpoint).toBe("");
	expect(savedSearchEndpoint()).toBe("");
	expect("searchEndpoint" in stored()).toBe(false);
});

test("an unrelated save keeps the saved endpoint", () => {
	save({ searchEndpoint: "https://search.test/api" });
	expect(save({ model: "m2" }).searchEndpoint).toBe("https://search.test/api");
});
