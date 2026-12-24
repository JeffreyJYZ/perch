// One JSON key, no default written, unknown values clear it. Temp dir, no OS calls.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "./index.ts";
import { settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-accent-settings-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const stored = (): Record<string, unknown> => JSON.parse(readFileSync(settingsPath(), "utf8"));
const legacy = () =>
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x/v1", model: "m", theme: "dark" }));

test("absent or unknown reads as system", () => {
	legacy();
	expect(read().accent).toBe("system");
	writeFileSync(settingsPath(), JSON.stringify({ ...stored(), accent: "sepia" }));
	expect(read().accent).toBe("system");
});

test("a valid choice persists and a second read returns it", () => {
	legacy();
	expect(save({ accent: "teal" }).accent).toBe("teal");
	expect(read().accent).toBe("teal");
	expect(stored().accent).toBe("teal");
	expect(save({ model: "m2" }).accent).toBe("teal");
});

test("system clears the key and leaves an old file byte-identical", () => {
	legacy();
	const before = stored();
	expect(save({ accent: "system" }).accent).toBe("system");
	expect(stored()).toEqual(before);
	save({ accent: "violet" });
	expect(save({ accent: "system" }).accent).toBe("system");
	expect("accent" in stored()).toBe(false);
});

test("an unknown save clears the key and restores the CSS default", () => {
	legacy();
	save({ accent: "green" });
	expect(save({ accent: "blue" }).accent).toBe("system");
	expect("accent" in stored()).toBe(false);
});
