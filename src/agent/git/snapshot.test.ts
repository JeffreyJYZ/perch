import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capture, forgetSnapshot, snapshotOf, treeOf } from "./snapshot.ts";

let dir: string;

function git(...args: string[]): string {
	const run = Bun.spawnSync(["git", ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
	return new TextDecoder().decode(run.stdout);
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-snapshot-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	writeFileSync(join(dir, "tracked.txt"), "old\n");
	git("add", "tracked.txt");
	git("commit", "-qm", "base");
	// Leave a real stash, a staged file, an edit and an untracked file in the person's repo.
	writeFileSync(join(dir, "tracked.txt"), "stashed\n");
	git("stash", "push", "-qm", "keep");
	writeFileSync(join(dir, "tracked.txt"), "new\n");
	writeFileSync(join(dir, "fresh.txt"), "untracked\n");
	writeFileSync(join(dir, "staged.txt"), "staged\n");
	git("add", "staged.txt");
});

afterEach(() => {
	forgetSnapshot("s1");
	rmSync(dir, { recursive: true, force: true });
});

/** The five things a capture must never change: worktree view, raw index, HEAD, stash, commits. */
function fingerprint() {
	return {
		status: git("status", "--porcelain"),
		index: readFileSync(join(dir, ".git", "index")),
		head: git("rev-parse", "HEAD"),
		stash: git("stash", "list"),
		count: git("rev-list", "--all", "--count"),
	};
}

test("a capture leaves the person's repository completely alone", async () => {
	const before = fingerprint();
	const got = await capture(dir, "s1");
	const after = fingerprint();
	expect(got.ok).toBe(true);
	expect(after).toEqual(before);
	expect(snapshotOf("s1")?.tree).toBe(got.ok ? got.tree : "");
});

test("the tree holds current bytes, including untracked and edited files", async () => {
	const found = await treeOf(dir);
	expect(found.ok).toBe(true);
	if (!found.ok) return;
	expect(git("cat-file", "blob", `${found.tree}:tracked.txt`)).toBe("new\n");
	expect(git("cat-file", "blob", `${found.tree}:fresh.txt`)).toBe("untracked\n");
	expect(git("cat-file", "blob", `${found.tree}:staged.txt`)).toBe("staged\n");
});

test("capture records a tree and forget drops it", async () => {
	const got = await capture(dir, "s1");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.tree).toMatch(/^[0-9a-f]{40}$/);
	expect(typeof got.at).toBe("number");
	forgetSnapshot("s1");
	expect(snapshotOf("s1")).toBeUndefined();
});

test("refuses a directory that is not a git worktree in words", async () => {
	const plain = mkdtempSync(join(tmpdir(), "perch-nogit-"));
	try {
		const got = await capture(plain, "s1");
		expect(got.ok).toBe(false);
		if (got.ok) return;
		expect(got.reason).toContain("snapshot could not read the worktree");
	} finally {
		rmSync(plain, { recursive: true, force: true });
	}
});
