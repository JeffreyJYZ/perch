// Variant persistence: absent by default and byte-identical to an old file, stored only
// when chosen, carried across unrelated saves, and cleared by a value that is not one of
// the three efforts. Fake keychain, injected temp dir, no OS keychain touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { settingsPatchOf } from "../rpc/settings-patch.ts";
import { defaultWire } from "../rpc/wire.ts";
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

const empty: KeychainDriver = {
	get: () => ({ found: false }),
	set() {},
	delete() {},
};

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-settings-variant-"));
	setDataDir(dir);
	setKeychain(empty);
	setSettingsNote(() => {});
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const disk = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;

test("default settings carry no variant and write no key", () => {
	expect("variant" in read()).toBe(false);
	save({ model: "m1" });
	expect("variant" in disk()).toBe(false);
});

test("selecting HIGH persists through settings.save and a fresh read", () => {
	const saved = save(settingsPatchOf({ variant: "high" }));
	expect(saved.variant).toBe("high");
	expect(disk().variant).toBe("high");
	expect(read().variant).toBe("high");
});

test("an unrelated save carries the variant forward", () => {
	save({ variant: "medium" });
	expect(save({ model: "m2" }).variant).toBe("medium");
	expect(disk().variant).toBe("medium");
});

test("a value that is not a variant clears the key back to the provider default", () => {
	save({ variant: "low" });
	expect("variant" in save({ variant: "max" })).toBe(false);
	expect("variant" in disk()).toBe(false);
});

test("a hand-edited bad variant reads as none and is not stored again", () => {
	writeFileSync(
		settingsPath(),
		JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark", variant: "ultra" }),
	);
	expect("variant" in read()).toBe(false);
	save({ model: "m2" });
	expect("variant" in disk()).toBe(false);
});

test("the request wire carries a stored variant and omits the field when none is chosen", () => {
	save({ baseUrl: "https://openrouter.ai/api/v1", model: "m1" });
	expect("variant" in defaultWire(() => "sk-test")()).toBe(false);
	save({ variant: "high" });
	expect(defaultWire(() => "sk-test")().variant).toBe("high");
});
