// Create a session's worktree repository. The real runner is the same git plumbing
// the rest of the app uses; a test injects a runner so no test ever spawns git.
// An existing .git refuses before the runner is reached, so a rejected press spawns nothing.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { detail, git, type GitRun } from "../agent/git/git-run.ts";

export type GitRunner = (cwd: string, args: string[]) => Promise<GitRun> | GitRun;

export const REPO_REFUSAL = "git.init needs a folder without a repository";
const NEEDS_WORKTREE = "git.init needs a session worktree";

/** A directory counts as a repository when it holds a .git entry. */
export function hasRepo(worktree: string): boolean {
	return Boolean(worktree) && existsSync(join(worktree, ".git"));
}

export interface InitAnswer {
	ok: true;
	path: string;
}

/**
 * Run `git init` once in a folder with no repository. `run` is injectable; the
 * default is the real git runner. The preflight refusal happens before any spawn.
 */
export async function initRepo(worktree: string, run: GitRunner = git): Promise<InitAnswer> {
	if (!worktree) throw new Error(NEEDS_WORKTREE);
	if (hasRepo(worktree)) throw new Error(REPO_REFUSAL);
	const result = await run(worktree, ["init"]);
	if (result.reason) throw new Error(`git init failed: ${result.reason}`);
	if (result.code !== 0) throw new Error(`git init failed: ${detail(result)}`);
	return { ok: true, path: worktree };
}
