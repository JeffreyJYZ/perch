import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gitBinary, resetGitBinary } from "./git-binary.ts";
import { git, worktreeMissing } from "./git-run.ts";

const made: string[] = [];

afterEach(() => {
	for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
	resetGitBinary();
});

function scratch(): string {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitrun-"));
	made.push(dir);
	return dir;
}

test("a missing cwd returns the named reason while git itself resolves", async () => {
	expect(gitBinary()).toBeTruthy();
	const gone = join(scratch(), "removed-worktree");
	mkdirSync(gone);
	rmSync(gone, { recursive: true, force: true });
	const run = await git(gone, ["rev-parse", "--show-toplevel"]);
	expect(run.code).toBeNull();
	expect(run.reason).toBe(worktreeMissing(gone));
	expect(run.reason).toBe(`worktree missing: ${gone}`);
});

test("an existing cwd still spawns git and answers", async () => {
	const dir = scratch();
	const run = await git(dir, ["--version"]);
	expect(run.reason).toBeUndefined();
	expect(run.code).toBe(0);
	expect(run.stdout).toContain("git version");
});

test("the missing-worktree sentence contains the path, never ENOENT or posix_spawn", async () => {
	const gone = join(scratch(), "gone");
	const run = await git(gone, ["status", "--porcelain"]);
	const reason = run.reason ?? "";
	expect(reason).toContain(gone);
	expect(reason).toContain("worktree missing");
	expect(reason).not.toContain("ENOENT");
	expect(reason).not.toContain("posix_spawn");
});

test("a cwd that is a regular file is refused the same way, never spawned", async () => {
	const file = join(scratch(), "not-a-directory");
	writeFileSync(file, "");
	const run = await git(file, ["status"]);
	expect(run.code).toBeNull();
	expect(run.reason).toBe(worktreeMissing(file));
	expect(run.reason).not.toContain("ENOTDIR");
});
