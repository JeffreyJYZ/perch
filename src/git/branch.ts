/**
 * Worktree branch reads and checkout. Every refusal is one sentence, shared by
 * the page and the backend. A dirty tree is refused before git checkout runs.
 */
import { detail, git, type GitRun } from "../agent/git/git-run.ts";
import { readMeta } from "../store/session-files.ts";

export interface BranchAnswer {
	ok: true;
	branch: string;
	branches: string[];
}
export interface CheckoutAnswer {
	ok: true;
	branch: string;
}

const NEEDS_ID = "worktree.branch needs a session id";
const DIRTY = "the worktree has uncommitted changes; commit or stash first";
const RUNNING = "a turn is running";
const NOT_A_REPO = "not a git repository";

/** Git's own stderr answer names a plain folder, not a failed command. */
function isNotRepo(run: GitRun): boolean {
	return run.stderr.includes(NOT_A_REPO);
}

function worktreeOf(id: string): string {
	if (!id) throw new Error(NEEDS_ID);
	const worktree = readMeta(id).worktree;
	if (!worktree) throw new Error(`no worktree for "${id}"`);
	return worktree;
}

/** Git prints these instead of a branch name when HEAD is detached. */
function isDetachedMarker(name: string): boolean {
	return name === "HEAD" || (name.startsWith("(") && name.endsWith(")"));
}

/** `%(HEAD)` marks the current branch with `*`, so one git call supplies both fields. */
export function split(lines: string[]): { current: string; branches: string[] } {
	const clean = lines
		.map((line) => line.replace(/^[* ]/, "").trim())
		.filter(Boolean)
		.filter((name) => !isDetachedMarker(name));
	const rawCurrent = lines.find((line) => line.startsWith("*"))?.slice(1).trim() ?? "";
	const current = isDetachedMarker(rawCurrent) ? "" : rawCurrent;
	const sorted = clean.sort();
	return {
		current,
		branches: current ? [current, ...sorted.filter((name) => name !== current)] : sorted,
	};
}

async function branchesIn(worktree: string): Promise<{ current: string; branches: string[] }> {
	const run = await git(worktree, ["branch", "--format=%(HEAD)%(refname:short)"]);
	// A picked folder without git is normal use: the page already has a no-branch state.
	if (isNotRepo(run)) return { current: "", branches: [] };
	if (run.reason) throw new Error(`branch list failed: ${run.reason}`);
	if (run.code !== 0) throw new Error(`branch list failed: ${detail(run)}`);
	return split(run.stdout.split(/\r?\n/));
}

/** Short local branch names, current first, remainder sorted. */
export async function worktreeBranch(id: string): Promise<BranchAnswer> {
	const worktree = worktreeOf(id);
	const { current, branches } = await branchesIn(worktree);
	return { ok: true, branch: current, branches };
}

/** Refuse a running turn, an unknown branch and a dirty tree before switching. */
export async function worktreeCheckout(
	id: string,
	branch: string,
	running: boolean,
): Promise<CheckoutAnswer> {
	const worktree = worktreeOf(id);
	if (running) throw new Error(RUNNING);
	const { branches } = await branchesIn(worktree);
	if (!branches.includes(branch)) throw new Error(`"${branch}" is not a branch in this worktree`);
	const status = await git(worktree, ["status", "--porcelain"]);
	if (status.reason) throw new Error(status.reason);
	if (status.code !== 0) throw new Error(`git status failed: ${detail(status)}`);
	if (status.stdout.trim()) throw new Error(DIRTY);
	const switched = await git(worktree, ["checkout", branch]);
	if (switched.reason) throw new Error(`checkout failed: ${switched.reason}`);
	if (switched.code !== 0) throw new Error(`checkout failed: ${detail(switched)}`);
	return { ok: true, branch };
}
