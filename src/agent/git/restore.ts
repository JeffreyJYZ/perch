/**
 * Undo is a boundary reset, not a merge. The restore set is the difference between the snapshot
 * tree and the worktree as git sees it now, so a file written by `patch` or `bash` is restored too.
 */
import { lstatSync, mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { message } from "../tools/exec-support.ts";
import { inside } from "../tools/fs-shared.ts";
import { detail, git } from "./git-run.ts";
import { snapshotOf, treeOf, type Snapshot } from "./snapshot.ts";

export type RestoreAnswer =
	| { ok: true; restored: string[]; removed: string[]; note: string }
	| { ok: false; reason: string };

interface Change {
	path: string;
	status: string;
}

/** With `-z --name-status`, git emits `STATUS\0PATH\0` pairs. */
function changes(stdout: string): Change[] {
	const fields = stdout.split("\0").filter((field) => field.length > 0);
	const out: Change[] = [];
	for (let index = 0; index + 1 < fields.length; index += 2) {
		out.push({ status: fields[index]?.slice(0, 1) ?? "?", path: fields[index + 1] ?? "" });
	}
	return out;
}

function confined(
	snapshot: Snapshot,
	raw: string,
): { ok: true; path: string } | { ok: false; reason: string } {
	const found = inside(snapshot.worktree, raw);
	if (!found.ok) return { ok: false, reason: `restore refused "${raw}": ${found.reason}` };
	const path = relative(found.root, found.path).split(sep).join("/");
	if (path === "" || path.startsWith("..")) {
		return { ok: false, reason: `restore refused "${raw}": resolves outside worktree` };
	}
	return { ok: true, path };
}

/** After a created file goes, empty ancestor dirs must not block writing back the old file. */
function prune(root: string, path: string): void {
	let dir = dirname(join(root, path));
	while (dir !== root && dir.startsWith(root + sep)) {
		try {
			rmdirSync(dir);
		} catch {
			break;
		}
		dir = dirname(dir);
	}
}

function noteOf(restored: string[], removed: string[]): string {
	const parts: string[] = [];
	if (restored.length > 0) parts.push(`restored ${restored.map((p) => `"${p}"`).join(", ")}`);
	if (removed.length > 0) parts.push(`removed ${removed.map((p) => `"${p}"`).join(", ")}`);
	return `Boundary restore, not a merge: ${parts.join(" and ")}. Hand edits made after that turn were reverted too.`;
}

/** Pass `loop.running(id)` as `running`: restoring mid-turn would race the writer. */
export async function restore(session: string, running = false): Promise<RestoreAnswer> {
	const snapshot = snapshotOf(session);
	if (!snapshot) return { ok: false, reason: "no snapshot for this session" };
	if (running) return { ok: false, reason: "a turn is running" };
	const now = await treeOf(snapshot.worktree);
	if (!now.ok) return now;
	if (now.tree === snapshot.tree) {
		return { ok: false, reason: "nothing changed since the snapshot" };
	}
	const diff = await git(snapshot.worktree, [
		"diff-tree",
		"-r",
		"--name-status",
		"-z",
		"--no-renames",
		snapshot.tree,
		now.tree,
	]);
	if (diff.reason) return { ok: false, reason: diff.reason };
	if (diff.code !== 0) {
		return { ok: false, reason: `restore could not compare the snapshot: ${detail(diff)}` };
	}
	const restored: string[] = [];
	const removed: string[] = [];
	for (const change of changes(diff.stdout)) {
		const found = confined(snapshot, change.path);
		if (!found.ok) return found;
		(change.status === "A" ? removed : restored).push(found.path);
	}
	if (restored.length === 0 && removed.length === 0) {
		return { ok: false, reason: "nothing changed since the snapshot" };
	}
	let scratch = "";
	try {
		for (const path of removed) {
			const abs = join(snapshot.worktree, path);
			try {
				const stat = lstatSync(abs);
				rmSync(abs, { recursive: stat.isDirectory() && !stat.isSymbolicLink(), force: true });
			} catch {
				/* already gone */
			}
			prune(snapshot.worktree, path);
		}
		if (restored.length > 0) {
			try {
				scratch = mkdtempSync(join(tmpdir(), "perch-restore-"));
			} catch (error) {
				return { ok: false, reason: `restore could not make a scratch index: ${message(error)}` };
			}
			const env = { GIT_INDEX_FILE: join(scratch, "index") };
			const read = await git(snapshot.worktree, ["read-tree", snapshot.tree], env);
			if (read.reason) return { ok: false, reason: read.reason };
			if (read.code !== 0) {
				return { ok: false, reason: `restore could not read the snapshot: ${detail(read)}` };
			}
			const write = await git(snapshot.worktree, ["checkout-index", "--force", "--", ...restored], env);
			if (write.reason) return { ok: false, reason: write.reason };
			if (write.code !== 0) {
				return { ok: false, reason: `restore could not write "${restored.join(", ")}": ${detail(write)}` };
			}
		}
	} finally {
		if (scratch) rmSync(scratch, { recursive: true, force: true });
	}
	return { ok: true, restored, removed, note: noteOf(restored, removed) };
}
