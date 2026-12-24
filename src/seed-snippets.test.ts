import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seedSnippets } from "./seed-snippets.ts";
import { seedAt, SEED_CLOCK_AGE_MS } from "./seed-time.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import { snippetsPath } from "./store/snippets.ts";

const FIXTURES = join(import.meta.dir, "fixtures");

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "perch-seed-snippets-")); setDataDir(dir); });
afterEach(() => { resetDataDir(); rmSync(dir, { recursive: true, force: true }); });

test("seedSnippets writes the fixture into snippets.json", () => {
	const result = seedSnippets({ value: "saved", fixturesDir: FIXTURES, say: () => {} });
	expect(result.snippets?.length).toBe(2);
	expect(existsSync(snippetsPath())).toBe(true);
	const raw = JSON.parse(readFileSync(snippetsPath(), "utf8"));
	expect(raw).toHaveLength(2);
});

test("snippet times resolve against the seed clock and keep their one-second gap", () => {
	const now = Date.UTC(2026, 11, 15, 10, 0, 0);
	seedSnippets({ value: "saved", fixturesDir: FIXTURES, now, say: () => {} });
	const raw = JSON.parse(readFileSync(snippetsPath(), "utf8")) as Array<{
		at: number;
		atOffsetMs?: unknown;
	}>;
	expect(raw.map((snippet) => snippet.at)).toEqual([
		seedAt(now, 0),
		seedAt(now, 1000),
	]);
	expect(raw.every((snippet) => snippet.atOffsetMs === undefined)).toBe(true);
	expect(now - raw[0].at).toBe(SEED_CLOCK_AGE_MS);
});
