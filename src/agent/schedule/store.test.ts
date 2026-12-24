import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { MAX_PER_SESSION, REFUSAL } from "./limits.ts";
import { ScheduleStore, schedulePath } from "./store.ts";

let dir: string;
let store: ScheduleStore;
const NOW = 1_700_000_000_000;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-schedule-store-"));
	setDataDir(dir);
	store = new ScheduleStore();
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("the on-disk document is version 1 with flat entries", () => {
	expect(store.all()).toEqual([]);
	const added = store.add("s1", "check builds", NOW + 60_000, NOW);
	expect(added.ok).toBe(true);
	const doc = JSON.parse(readFileSync(schedulePath(), "utf8"));
	expect(doc.version).toBe(1);
	expect(Object.keys(doc).sort()).toEqual(["entries", "version"]);
	expect(doc.entries).toHaveLength(1);
	expect(Object.keys(doc.entries[0]).sort()).toEqual([
		"createdAt",
		"dueAt",
		"id",
		"prompt",
		"session",
	]);
	expect(doc.entries[0]).toMatchObject({
		session: "s1",
		prompt: "check builds",
		dueAt: NOW + 60_000,
	});
});

test("a fresh store reads the same entries back", () => {
	store.add("s1", "first", NOW + 10_000, NOW);
	store.add("s2", "second", NOW + 20_000, NOW);
	const reloaded = new ScheduleStore();
	expect(reloaded.all().map((entry) => entry.prompt).sort()).toEqual(["first", "second"]);
	expect(reloaded.forSession("s1").map((entry) => entry.prompt)).toEqual(["first"]);
});

test("remove takes an entry out of the file and hands it back", () => {
	const added = store.add("s1", "first", NOW + 10_000, NOW);
	if (!added.ok) throw new Error("add refused");
	expect(store.remove(added.entry.id)?.prompt).toBe("first");
	expect(new ScheduleStore().all()).toEqual([]);
	expect(store.remove("missing")).toBeUndefined();
});

test(`the cap is ${MAX_PER_SESSION} live entries per session`, () => {
	for (let i = 0; i < MAX_PER_SESSION; i++) {
		expect(store.add("s1", `prompt ${i}`, NOW + i + 1, NOW).ok).toBe(true);
	}
	expect(store.add("s1", "one too many", NOW + 100, NOW)).toEqual({
		ok: false,
		reason: REFUSAL.cap,
	});
	// Another session keeps its own allowance.
	expect(store.add("s2", "fine", NOW + 100, NOW).ok).toBe(true);
});

test("a torn file reads as an empty schedule instead of throwing", () => {
	writeFileSync(schedulePath(), "{ not json");
	expect(new ScheduleStore().all()).toEqual([]);
});
