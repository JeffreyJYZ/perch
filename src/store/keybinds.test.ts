// Store-side keybind tests: an injected temp dir, a fake keychain, no OS calls and no network.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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
import { DEFAULT_CHORDS } from "../../public/ui/keymap.js";
import { read, save } from "./settings.ts";
import { settingsPath } from "./paths.ts";

let dir: string;
let notes: string[];

const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set() {},
	delete() {},
};

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-keybinds-test-"));
	setDataDir(dir);
	notes = [];
	setKeychain(fake);
	setSettingsNote((text) => notes.push(text));
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("an empty table reads back as today's chords with no refusals", () => {
	save({}); // create the file so the stored shape can be checked too
	const { keybinds } = read();
	expect(keybinds.chords).toEqual(DEFAULT_CHORDS);
	expect(keybinds.refusals).toEqual([]);
	expect(Object.keys(JSON.parse(readFileSync(settingsPath(), "utf8")))).not.toContain("keybinds");
});

test("a saved chord is persisted and read back over the defaults", () => {
	save({ keybinds: { search: "mod+j" } });
	const { keybinds } = read();
	expect(keybinds.chords.search).toBe("mod+j");
	expect(keybinds.chords.palette).toBe(DEFAULT_CHORDS.palette);
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).keybinds).toEqual({ search: "mod+j" });
	expect(notes).toEqual([]);
});

test("a conflicting pair is refused with both action names and leaves the file clean", () => {
	save({ keybinds: { search: "mod+k" } });
	const { keybinds } = read();
	expect(keybinds.chords.search).toBe(DEFAULT_CHORDS.search);
	expect(keybinds.chords.palette).toBe(DEFAULT_CHORDS.palette);
	expect(keybinds.refusals[0]).toContain("search");
	expect(keybinds.refusals[0]).toContain("palette");
	expect(notes[0]).toContain("one key answers one action");
	// The chord is kept for the pane to show the refusal, but neither action holds it.
	expect(JSON.parse(readFileSync(settingsPath(), "utf8")).keybinds).toEqual({ search: "mod+k" });
});

test("a chord that cannot be parsed is refused and never applied", () => {
	save({ keybinds: { palette: "hyper+k" } });
	const { keybinds } = read();
	expect(keybinds.chords.palette).toBe(DEFAULT_CHORDS.palette);
	expect(keybinds.refusals[0]).toContain("not a chord");
	expect(notes[0]).toContain("not a chord");
});

test("a save without keybinds keeps the ones already stored", () => {
	save({ keybinds: { search: "mod+j" } });
	save({ model: "m2" });
	expect(read().keybinds.chords.search).toBe("mod+j");
});

test("clearing the table returns every chord to its default", () => {
	save({ keybinds: { search: "mod+j" } });
	const cleared = save({ keybinds: {} });
	expect(cleared.keybinds.chords).toEqual(DEFAULT_CHORDS);
	expect(JSON.parse(readFileSync(settingsPath(), "utf8"))).not.toHaveProperty("keybinds");
});
