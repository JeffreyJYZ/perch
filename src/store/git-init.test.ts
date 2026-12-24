// git.init preflight: an existing repo refuses before any runner, a clean folder spawns once.
// No test here touches real git; the runner is always injected.
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GitRun } from "../agent/git/git-run.ts";
import { hasRepo, initRepo, type GitRunner } from "./git-init.ts";

function fake(code = 0): { run: GitRunner; calls: { cwd: string; args: string[] }[] } {
	const calls: { cwd: string; args: string[] }[] = [];
	const run: GitRunner = (cwd, args) => {
		calls.push({ cwd, args });
		return Promise.resolve({ stdout: "", stderr: "", code } satisfies GitRun);
	};
	return { run, calls };
}

test("hasRepo reads the .git entry only", () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitinit-"));
	try {
		expect(hasRepo(dir)).toBe(false);
		mkdirSync(join(dir, ".git"));
		expect(hasRepo(dir)).toBe(true);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a confirmed init calls the injected runner once with git init", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitinit-"));
	try {
		const { run, calls } = fake();
		expect(await initRepo(dir, run)).toEqual({ ok: true, path: dir });
		expect(calls).toEqual([{ cwd: dir, args: ["init"] }]);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("an existing repo refuses verbatim, so a rejected second press spawns nothing", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitinit-"));
	try {
		mkdirSync(join(dir, ".git"));
		const { run, calls } = fake();
		await expect(initRepo(dir, run)).rejects.toThrow("git.init needs a folder without a repository");
		expect(calls).toEqual([]); // a rejected second press for Create Git repo spawns nothing
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a failing git exit is a refusal, not a silent success", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitinit-"));
	try {
		const { run } = fake(128);
		await expect(initRepo(dir, run)).rejects.toThrow("git init failed");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
