// Timeline layout persistence. Temp dir, fake keychain, no OS calls and no network.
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
import { read, save, setSettingsNote } from "./settings.ts";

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
	dir = mkdtempSync(join(tmpdir(), "perch-layout-settings-"));
	setDataDir(dir);
	secrets = new Map();
	setKeychain(fake);
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const stored = (): string => readFileSync(settingsPath(), "utf8");
const legacy = () =>
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));

test("an absent setting renders Standard/Comfortable and an unrelated save is byte-identical", () => {
	legacy();
	const before = stored();
	expect(read().timelineWidth).toBe("standard");
	expect(read().density).toBe("comfortable");
	save({ model: "m" });
	expect(JSON.parse(stored())).toEqual(JSON.parse(before));
	expect("timelineWidth" in JSON.parse(stored())).toBe(false);
	expect("density" in JSON.parse(stored())).toBe(false);
	expect("timelineBackground" in JSON.parse(stored())).toBe(false);
	expect("customWidth" in JSON.parse(stored())).toBe(false);
	expect(read().timelineBackground).toBe("canvas");
	expect(read().customWidth).toBeUndefined();
});

test("Wide and Compact round trip and survive an unrelated save", () => {
	legacy();
	const saved = save({ timelineWidth: "wide", density: "compact" });
	expect([saved.timelineWidth, saved.density]).toEqual(["wide", "compact"]);
	expect(JSON.parse(stored()).timelineWidth).toBe("wide");
	expect(JSON.parse(stored()).density).toBe("compact");
	save({ theme: "light" });
	expect(read().timelineWidth).toBe("wide");
	expect(read().density).toBe("compact");
});

test("setting both back to defaults removes the keys again", () => {
	legacy();
	save({ timelineWidth: "wide", density: "compact" });
	save({ timelineWidth: "standard", density: "comfortable" });
	expect(JSON.parse(stored())).toEqual({ baseUrl: "https://x/v1", model: "m", theme: "dark" });
	expect(read().timelineWidth).toBe("standard");
	expect(read().density).toBe("comfortable");
});

test("hand-edited values fall back to defaults without a write", () => {
	legacy();
	writeFileSync(settingsPath(), JSON.stringify({ ...JSON.parse(stored()), timelineWidth: "huge", density: "cramped" }));
	expect(read().timelineWidth).toBe("standard");
	expect(read().density).toBe("comfortable");
});

test("Raised round trips and returning to Canvas removes the key", () => {
	legacy();
	save({ timelineBackground: "raised" });
	expect(read().timelineBackground).toBe("raised");
	expect(JSON.parse(stored()).timelineBackground).toBe("raised");
	save({ timelineBackground: "canvas" });
	expect("timelineBackground" in JSON.parse(stored())).toBe(false);
	expect(read().timelineBackground).toBe("canvas");
});

test("Custom width round trips; an invalid value keeps the last good one with one note", () => {
	legacy();
	const notes: string[] = [];
	setSettingsNote((text) => notes.push(text));
	try {
		save({ timelineWidth: "custom", customWidth: 60 });
		expect(read().customWidth).toBe(60);
		expect(JSON.parse(stored()).customWidth).toBe(60);
		notes.length = 0;
		save({ customWidth: 4 });
		expect(read().customWidth).toBe(60);
		expect(notes.length).toBe(1);
		save({ timelineWidth: "standard" });
		expect("customWidth" in JSON.parse(stored())).toBe(false);
	} finally {
		setSettingsNote(() => {});
	}
});

test("font size still round trips through the same layout module", () => {
	save({ fontSize: 16 });
	expect(read().fontSize).toBe(16);
	save({ density: "compact" });
	expect(read().fontSize).toBe(16);
	save({ fontSize: "" });
	expect(read().fontSize).toBeUndefined();
});
