/**
 * The worktree lease: exactly the path this run created is removed, on every exit
 * path, and a survivor fails the run by name. Never a glob — a sibling's tree is
 * not ours to delete.
 */
import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	parseWorktreeList,
	underRoot,
	worktreeFailure,
	worktreeGate,
	worktreeLease,
} from "./worktree.ts";

const PORCELAIN = `worktree /Users/jyz/dev/apps/perch-crust
HEAD 7e5a8c1d
branch refs/heads/main

worktree /Users/jyz/dev/worktrees/perch-crust/capture-1-2
HEAD 7e5a8c1d
detached

`;

test("porcelain paths are read, the detached marker is not a path", () => {
	expect(parseWorktreeList(PORCELAIN)).toEqual([
		"/Users/jyz/dev/apps/perch-crust",
		"/Users/jyz/dev/worktrees/perch-crust/capture-1-2",
	]);
});

test("only trees under this run's root enter the gate", () => {
	const paths = parseWorktreeList(PORCELAIN);
	expect(underRoot(paths, "/Users/jyz/dev/worktrees/perch-crust")).toEqual([
		"/Users/jyz/dev/worktrees/perch-crust/capture-1-2",
	]);
});

test("a surviving tree fails the run and names its path", () => {
	const line = worktreeFailure([], ["/w/capture-1"], "/w/capture-1");
	expect(line).toBe("worktrees left behind: baseline 0 after 1 | /w/capture-1");
});

test("a count that grew without the recorded path still fails, naming the extra", () => {
	expect(worktreeFailure(["/w/old"], ["/w/old", "/w/new"], "/w/gone")).toBe(
		"worktrees left behind: baseline 1 after 2 | /w/new",
	);
});

test("a run that removed its tree and added none is clean", () => {
	expect(worktreeFailure(["/w/old"], ["/w/old"], "/w/old-removed")).toBe("");
});

test("the gate never throws, since it runs in a finally ahead of the report", async () => {
	const clean = await worktreeGate("/repo", "/w", [], "/w/capture-1", async () => ["/repo"]);
	expect(clean).toEqual({ after: [], failure: "" });
	const broken = await worktreeGate("/repo", "/w", [], "/w/capture-1", async () => {
		throw new Error("git exploded");
	});
	expect(broken.failure).toBe("worktrees check failed: git exploded | /w/capture-1");
	const leaked = await worktreeGate("/repo", "/w", [], "/w/capture-1", async () => ["/w/capture-1"]);
	expect(leaked.failure).toBe("worktrees left behind: baseline 0 after 1 | /w/capture-1");
});

test("the lease removes once, even when dispose runs twice", async () => {
	const calls: string[][] = [];
	const lease = worktreeLease({
		repo: "/repo",
		path: "/w/capture-1",
		runner: async (args) => {
			calls.push(args);
			return "";
		},
		exists: () => false,
	});
	await lease.create("HEAD");
	expect(lease.live()).toBe(true);
	expect(calls[0]).toEqual(["worktree", "add", "--detach", "/w/capture-1", "HEAD"]);
	await lease.dispose();
	await lease.dispose();
	expect(lease.live()).toBe(false);
	expect(calls.filter((args) => args[0] === "worktree" && args[1] === "remove")).toEqual([
		["worktree", "remove", "--force", "/w/capture-1"],
	]);
});

test("a lease that never created a tree removes nothing", async () => {
	const calls: string[][] = [];
	const lease = worktreeLease({
		repo: "/repo",
		path: "/w/capture-1",
		runner: async (args) => {
			calls.push(args);
			return "";
		},
		exists: () => false,
	});
	await lease.dispose();
	expect(calls).toEqual([]);
});

test("a git refusal falls back to removing the exact path and pruning", async () => {
	const calls: string[][] = [];
	const removed: string[] = [];
	const lease = worktreeLease({
		repo: "/repo",
		path: "/w/capture-1",
		runner: async (args) => {
			calls.push(args);
			if (args[1] === "remove") throw new Error("fatal: validation failed");
			return "";
		},
		exists: () => true,
		removeDir: (path) => removed.push(path),
		log: () => {},
	});
	await lease.create("HEAD");
	await lease.dispose();
	expect(removed).toEqual(["/w/capture-1"]);
	expect(calls.some((args) => args[1] === "prune")).toBe(true);
});

test("a failed add drops the admin entry and reports the failure", async () => {
	const calls: string[][] = [];
	const lease = worktreeLease({
		repo: "/repo",
		path: "/w/capture-1",
		runner: async (args) => {
			calls.push(args);
			if (args[1] === "add") throw new Error("fatal: already registered");
			return "";
		},
		exists: () => false,
	});
	await expect(lease.create("HEAD")).rejects.toThrow("already registered");
	expect(calls.some((args) => args[1] === "prune")).toBe(true);
	expect(lease.live()).toBe(false);
});

const hasGit = Bun.spawnSync(["git", "--version"]).exitCode === 0;

test.skipIf(!hasGit)("a real lease removes the tree it created and leaves the checkout", async () => {
	// git reports real paths; macOS tmpdir is a /var symlink, so canonicalise first.
	const root = realpathSync(mkdtempSync(join(tmpdir(), "perch-lease-")));
	const repo = join(root, "repo");
	const tree = join(root, "trees", "capture-1-2");
	mkdirSync(repo);
	mkdirSync(join(root, "trees"));
	const git = (args: string[]): string => {
		const proc = Bun.spawnSync(["git", ...args], { cwd: repo, stdout: "pipe", stderr: "pipe" });
		if (proc.exitCode !== 0) throw new Error(proc.stderr.toString());
		return proc.stdout.toString().trim();
	};
	try {
		git(["init", "-q"]);
		git(["config", "user.email", "probe@example.com"]);
		git(["config", "user.name", "probe"]);
		writeFileSync(join(repo, "a.txt"), "a");
		git(["add", "."]);
		git(["commit", "-qm", "one"]);
		const lease = worktreeLease({ repo, path: tree });
		await lease.create("HEAD");
		expect(existsSync(tree)).toBe(true);
		expect(parseWorktreeList(git(["worktree", "list", "--porcelain"]))).toContain(tree);
		await lease.dispose();
		expect(existsSync(tree)).toBe(false);
		expect(parseWorktreeList(git(["worktree", "list", "--porcelain"]))).not.toContain(tree);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});