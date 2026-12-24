/**
 * A snapshot is a git tree object built in a scratch index outside the repository. No commit, no
 * stash, no ref moves, and the person's .git/index is never opened: their repository stays as it was.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { message } from "../tools/exec-support.ts";
import { detail, git } from "./git-run.ts";

export interface Snapshot {
	session: string;
	worktree: string;
	tree: string;
	at: number;
}

const taken = new Map<string, Snapshot>();
const redos = new Map<string, Snapshot[]>();
const REDO_CAP = 10;

export function snapshotOf(session: string): Snapshot | undefined {
	return taken.get(session);
}

/** Redoing across a new turn would overwrite that turn's work, so a capture drops the stack. */
export function clearRedo(session: string): void {
	redos.delete(session);
}

/** Undo pushes the tree it found; only the last ten can be redone. */
export function pushRedo(session: string, snapshot: Snapshot): void {
	const stack = redos.get(session) ?? [];
	stack.push(snapshot);
	if (stack.length > REDO_CAP) stack.splice(0, stack.length - REDO_CAP);
	redos.set(session, stack);
}

export function popRedo(session: string): Snapshot | undefined {
	const stack = redos.get(session);
	const last = stack?.pop();
	if (stack?.length === 0) redos.delete(session);
	return last;
}

export function forgetSnapshot(session: string): void {
	taken.delete(session);
	redos.delete(session);
}

export type TreeAnswer = { ok: true; tree: string } | { ok: false; reason: string };

/**
 * Hash the worktree into a tree object. A throwaway index seeded empty means every current,
 * non-ignored file is staged as a blob; `write-tree` stores the tree and returns its id. The
 * scratch dir lives in the system temp, never under the worktree, so git cannot touch their index.
 */
export async function treeOf(worktree: string): Promise<TreeAnswer> {
	let scratch = "";
	try {
		scratch = mkdtempSync(join(tmpdir(), "perch-snapshot-"));
	} catch (error) {
		return { ok: false, reason: `snapshot could not make a scratch index: ${message(error)}` };
	}
	const env = { GIT_INDEX_FILE: join(scratch, "index") };
	try {
		const empty = await git(worktree, ["read-tree", "--empty"], env);
		if (empty.reason) return { ok: false, reason: empty.reason };
		if (empty.code !== 0) {
			return { ok: false, reason: `snapshot could not read the worktree: ${detail(empty)}` };
		}
		const add = await git(worktree, ["add", "-A", "--", "."], env);
		if (add.reason) return { ok: false, reason: add.reason };
		if (add.code !== 0) {
			return { ok: false, reason: `snapshot could not stage the worktree: ${detail(add)}` };
		}
		const written = await git(worktree, ["write-tree"], env);
		if (written.reason) return { ok: false, reason: written.reason };
		if (written.code !== 0) {
			return { ok: false, reason: `snapshot could not write a tree: ${detail(written)}` };
		}
		const tree = written.stdout.trim();
		if (!tree) return { ok: false, reason: "snapshot could not write a tree: no tree id" };
		return { ok: true, tree };
	} finally {
		if (scratch) rmSync(scratch, { recursive: true, force: true });
	}
}

export type CaptureAnswer =
	| { ok: true; tree: string; at: number }
	| { ok: false; reason: string };

/** Call at a turn boundary, before the turn starts writing. Replaces any earlier snapshot. */
export async function capture(worktree: string, session: string): Promise<CaptureAnswer> {
	clearRedo(session);
	const found = await treeOf(worktree);
	if (!found.ok) return found;
	const at = Date.now();
	taken.set(session, { session, worktree, tree: found.tree, at });
	return { ok: true, tree: found.tree, at };
}
