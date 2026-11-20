import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diffPath, fileDiff, MAX_DIFF_CHARS, worktreeDiff } from "./diff.ts";

let dir: string;

function git(...args: string[]): void {
	const run = Bun.spawnSync(["git", ...args], { cwd: dir, stdout: "ignore", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-gitdiff-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	writeFileSync(join(dir, "tracked.txt"), "old\n");
	git("add", "tracked.txt");
	git("commit", "-qm", "base");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("diffs a modified tracked file", async () => {
	writeFileSync(join(dir, "tracked.txt"), "new\n");
	const got = await fileDiff(dir, "tracked.txt");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.files).toHaveLength(1);
	expect(got.files[0]?.path).toBe("tracked.txt");
	expect(got.files[0]?.diff).toContain("-old");
	expect(got.files[0]?.diff).toContain("+new");
	expect(got.truncated).toBeUndefined();
});

test("diffs a new untracked file", async () => {
	writeFileSync(join(dir, "fresh.txt"), "hello\n");
	const got = await fileDiff(dir, "fresh.txt");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.files[0]?.path).toBe("fresh.txt");
	expect(got.files[0]?.diff).toContain("+hello");
});

test("diffs a staged file", async () => {
	writeFileSync(join(dir, "staged.txt"), "staged line\n");
	git("add", "staged.txt");
	const got = await fileDiff(dir, "staged.txt");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.files[0]?.diff).toContain("+staged line");
});

test("refuses a path outside the worktree in words", async () => {
	expect(await fileDiff(dir, "../escape.txt")).toEqual({
		ok: false,
		reason: 'refusing path "../escape.txt": resolves outside worktree',
	});
	expect(await fileDiff(dir, 7 as unknown as string)).toEqual({
		ok: false,
		reason: "path must be a non-empty string",
	});
});

test("normalizes absolute and dotted paths", () => {
	expect(diffPath(dir, join(realpathSync(dir), "tracked.txt"))).toEqual({
		ok: true,
		path: "tracked.txt",
	});
	expect(diffPath(dir, "./tracked.txt")).toEqual({ ok: true, path: "tracked.txt" });
});

test("worktreeDiff lists every tracked change", async () => {
	writeFileSync(join(dir, "tracked.txt"), "new\n");
	writeFileSync(join(dir, "second.txt"), "first\n");
	git("add", "second.txt");
	git("commit", "-qm", "second");
	writeFileSync(join(dir, "second.txt"), "changed\n");
	const got = await worktreeDiff(dir);
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.files.map((file) => file.path)).toEqual(["second.txt", "tracked.txt"]);
});

test("caps a large diff and marks it truncated", async () => {
	writeFileSync(join(dir, "tracked.txt"), `${"x".repeat(MAX_DIFF_CHARS + 500)}\n`);
	const got = await fileDiff(dir, "tracked.txt");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.truncated).toBe(true);
	expect(got.files[0]?.diff).toContain("[truncated");
});
