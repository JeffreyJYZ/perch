import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GIT_MISSING, pinGitBinary, resetGitBinary } from "../agent/git/git-binary.ts";
import { git } from "../agent/git/git-run.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { writeMeta } from "../store/session-files.ts";
import { split, worktreeBranch, worktreeCheckout } from "./branch.ts";

// Real work in these tests runs longer than bun's 5s default under full-suite load.
const TEST_TIMEOUT_MS = 15_000;

let dir: string;
let repo: string;

function command(args: string[]): string {
	const run = Bun.spawnSync(["git", "-C", repo, ...args], {
		stdout: "pipe",
		stderr: "pipe",
	});
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${run.stderr.toString()}`);
	return run.stdout.toString().trim();
}

function meta(id: string, worktree: string): void {
	writeMeta({ id, title: id, worktree, model: "", createdAt: 1, updatedAt: 1 });
}

/** A git that answers on stderr and exits non-zero, so a named failure is data. */
function fakeGit(message: string): string {
	const file = join(dir, "fake-git");
	writeFileSync(file, `#!/bin/sh\nprintf '%s\\n' "${message}" >&2\nexit 128\n`, { mode: 0o755 });
	return file;
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-branch-"));
	repo = join(dir, "repo");
	Bun.spawnSync(["git", "init", "-q", "-b", "main", repo]);
	command(["config", "user.email", "t@t.test"]);
	command(["config", "user.name", "test"]);
	writeFileSync(join(repo, "file.txt"), "one\n");
	command(["add", "."]);
	command(["commit", "-q", "-m", "init"]);
	command(["branch", "dev"]);
	command(["branch", "alpha"]);
	setDataDir(dir);
	meta("s1", repo);
});

afterEach(() => {
	resetGitBinary();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("list returns the current branch first, then the rest sorted", async () => {
	expect(await worktreeBranch("s1")).toEqual({
		ok: true,
		branch: "main",
		branches: ["main", "alpha", "dev"],
	});
}, TEST_TIMEOUT_MS);

test("a bogus branch name refuses with the exact sentence", async () => {
	await expect(worktreeCheckout("s1", "nope", false)).rejects.toThrow(
		'"nope" is not a branch in this worktree',
	);
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
}, TEST_TIMEOUT_MS);

test("a dirty tree refuses before checkout and leaves the branch unchanged", async () => {
	writeFileSync(join(repo, "file.txt"), "two\n");
	await expect(worktreeCheckout("s1", "dev", false)).rejects.toThrow(
		"the worktree has uncommitted changes; commit or stash first",
	);
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
}, TEST_TIMEOUT_MS);

test("checkout switches a clean temp repo and the list follows", async () => {
	expect(await worktreeCheckout("s1", "dev", false)).toEqual({ ok: true, branch: "dev" });
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("dev");
	expect(await worktreeBranch("s1")).toEqual({
		ok: true,
		branch: "dev",
		branches: ["dev", "alpha", "main"],
	});
}, TEST_TIMEOUT_MS);

test("a mid-turn session refuses in one sentence", async () => {
	await expect(worktreeCheckout("s1", "dev", true)).rejects.toThrow("a turn is running");
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
}, TEST_TIMEOUT_MS);

test("a missing id and a session without a worktree name the session", async () => {
	await expect(worktreeBranch("")).rejects.toThrow("worktree.branch needs a session id");
	meta("s2", "");
	await expect(worktreeBranch("s2")).rejects.toThrow('no worktree for "s2"');
}, TEST_TIMEOUT_MS);

test("an untracked file is an uncommitted change too", async () => {
	writeFileSync(join(repo, "extra.txt"), "new\n");
	await expect(worktreeCheckout("s1", "dev", false)).rejects.toThrow(
		"the worktree has uncommitted changes; commit or stash first",
	);
	expect((await git(repo, ["status", "--porcelain"])).stdout).toContain("extra.txt");
}, TEST_TIMEOUT_MS);

test("git's not-a-repository answer is a normal empty branch result", async () => {
	pinGitBinary(fakeGit("fatal: not a git repository (or any of the parent directories): .git"));
	expect(await worktreeBranch("s1")).toEqual({ ok: true, branch: "", branches: [] });
}, TEST_TIMEOUT_MS);

test("a picked folder without git is an empty result, not a banner", async () => {
	const picked = join(dir, "picked-folder");
	mkdirSync(picked);
	meta("s2", picked);
	expect(await worktreeBranch("s2")).toEqual({ ok: true, branch: "", branches: [] });
}, TEST_TIMEOUT_MS);

test("a real git failure still surfaces its reason", async () => {
	pinGitBinary(fakeGit("fatal: Permission denied"));
	await expect(worktreeBranch("s1")).rejects.toThrow("branch list failed: fatal: Permission denied");
}, TEST_TIMEOUT_MS);

test("a missing git binary still surfaces its reason", async () => {
	pinGitBinary(null);
	await expect(worktreeBranch("s1")).rejects.toThrow(GIT_MISSING);
}, TEST_TIMEOUT_MS);

test("split treats detached HEAD markers as no branch", () => {
	expect(split(["* HEAD", "  main"])).toEqual({ current: "", branches: ["main"] });
	expect(split(["* (no branch)", "  main"])).toEqual({ current: "", branches: ["main"] });
	expect(split(["* (HEAD detached at abc1234)", "  main"])).toEqual({ current: "", branches: ["main"] });
	expect(split(["* (HEAD detached from abc1234)", "  main"])).toEqual({ current: "", branches: ["main"] });
	expect(split(["* main", "  dev"])).toEqual({ current: "main", branches: ["main", "dev"] });
}, TEST_TIMEOUT_MS);

test("a detached worktree yields no current branch", async () => {
	command(["checkout", "--detach", "HEAD"]);
	expect(await worktreeBranch("s1")).toEqual({
		ok: true,
		branch: "",
		branches: ["alpha", "dev", "main"],
	});
}, TEST_TIMEOUT_MS);
