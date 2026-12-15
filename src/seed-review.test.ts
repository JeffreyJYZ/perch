import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diffCommand } from "./rpc/diff.ts";
import { SEED_ACTION } from "./seed.ts";
import { seedReview, type SeedReviewOptions } from "./seed-review.ts";
import { writtenPaths } from "./agent/git/last-turn.ts";
import { resetDataDir, sessionLogPath, sessionMetaPath, setDataDir } from "./store/paths.ts";
import * as sessions from "./store/session.ts";

const FIXTURES = join(import.meta.dir, "fixtures");
const ID = "20261214-120000-1";
const FILE = "meter.ts";
const NOW = 1_800_000_000_000;
const ALIAS = join(tmpdir(), "perch-review-seed-worktree");

type Parked = Array<[string, Record<string, unknown> | undefined]>;
let root: string;
let home: string;
let parked: Parked;

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "perch-reviewseed-"));
	home = join(root, "home");
	setDataDir(join(home, "Library", "Application Support", "app.crust.perch-crust"));
	parked = [];
});
afterEach(() => {
	resetDataDir();
	rmSync(ALIAS, { recursive: true, force: true });
	rmSync(root, { recursive: true, force: true });
});

function seed(extra: SeedReviewOptions = {}) {
	return seedReview({
		value: "diff",
		fixturesDir: FIXTURES,
		home,
		now: NOW,
		say: () => {},
		enqueue: (action, args) => {
			parked.push([action, args]);
			return action;
		},
		...extra,
	});
}

test("the seeded session opens a real git diff with a non-empty patch", async () => {
	const result = seed();
	expect(result.reason).toBeUndefined();
	expect(result.id).toBe(ID);
	expect(result.worktree).toBe(ALIAS);
	expect(realpathSync(result.worktree!)).toBe(realpathSync(join(home, "perch-review-fixture")));
	expect(existsSync(join(result.worktree!, ".git"))).toBe(true);
	expect(existsSync(sessionMetaPath(ID))).toBe(true);
	expect(existsSync(sessionLogPath(ID))).toBe(true);
	expect(parked).toEqual([[SEED_ACTION, { id: ID }]]);

	const opened = sessions.open(ID);
	expect(opened.meta.worktree).toBe(result.worktree!);
	expect(writtenPaths(opened.meta.worktree, opened.items)).toEqual([FILE]);

	const answer = (await diffCommand({ id: ID })) as {
		ok?: boolean;
		files?: Array<{ path: string; diff: string }>;
		reason?: string;
	};
	expect(answer.ok).toBe(true);
	expect(answer.files).toHaveLength(1);
	expect(answer.files![0]!.path).toBe(FILE);
	const patch = answer.files![0]!.diff;
	expect(patch).toContain(`diff --git a/${FILE} b/${FILE}`);
	expect(patch).toContain("-  return total + 1;");
	expect(patch).toContain("+  return total + 2;");
	expect(patch).toContain("@@ -1,3 +1,3 @@");
});

test("the committed fixture is never a fixed epoch and the log carries relative clocks", () => {
	seed();
	const raw = readFileSync(sessionLogPath(ID), "utf8");
	expect(raw).not.toMatch(/\batOffsetMs\b/);
	const events = raw
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line) as { at: number; seq: number; item?: { kind?: string } });
	expect(events.map((event) => event.seq)).toEqual([1, 2, 3, 4]);
	expect(events.every((event) => event.at < NOW)).toBe(true);
	expect(events.map((event) => event.item?.kind)).toEqual([
		"user", "assistant", "tool", "assistant",
	]);
});

test("a known id is reused without rebuilding the repository", () => {
	const first = seed();
	const marker = join(first.worktree!, "marker.txt");
	writeFileSync(marker, "keep");
	const second = seed();
	expect(second.id).toBe(first.id);
	expect(existsSync(marker)).toBe(true);
	expect(parked).toHaveLength(2);
});

test("refusals name the cause before touching disk", () => {
	expect(seedReview({ value: "diff", bundleMarker: "/app/perch" }).reason).toContain("dev-only");
	expect(seed({ value: "bad name" }).reason).toContain("needs a fixture name");
	expect(seed({ value: "missing" }).reason).toContain("no review fixture");
	expect(existsSync(join(home, "perch-review-fixture"))).toBe(false);
});

test("a git failure refuses the seed instead of writing a broken session", () => {
	const result = seed({
		runGit: (cwd, args) =>
			args.includes("commit")
				? { code: 128, stdout: "", stderr: "author identity unknown" }
				: { code: 0, stdout: "ok" },
	});
	expect(result.reason).toContain("git commit failed: author identity unknown");
	expect(existsSync(sessionMetaPath(ID))).toBe(false);
	expect(parked).toEqual([]);
});
