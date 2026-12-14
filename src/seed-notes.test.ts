import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seedNotes } from "./seed-notes.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";

const FIXTURES = join(import.meta.dir, "fixtures");

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "perch-seed-notes-")); setDataDir(dir); });
afterEach(() => { resetDataDir(); rmSync(dir, { recursive: true, force: true }); });

test("seedNotes queues a notes.seed action with text", () => {
	const parked: Array<[string, Record<string, unknown> | undefined]> = [];
	const result = seedNotes({ value: "capture", fixturesDir: FIXTURES, enqueue: (a, b) => parked.push([a, b]), say: () => {} });
	expect(typeof result.text).toBe("string");
	expect(parked).toHaveLength(1);
	expect(parked[0][0]).toBe("notes.seed");
	expect(String(parked[0][1]?.text ?? "")).toContain("seeded note");
});
