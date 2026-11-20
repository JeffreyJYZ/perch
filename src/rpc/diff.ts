// The diff page command. Kept out of rpc.ts so that file stays a registry, not a
// second home for the git engine's behaviour.
import { diffPath, fileDiff, mergeDiffs } from "../agent/git/diff.ts";
import { writtenPaths } from "../agent/git/last-turn.ts";
import * as sessions from "../store/session.ts";

type Args = Record<string, unknown>;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

export async function diffCommand(args: Args): Promise<unknown> {
	const id = text(args, "id");
	if (!id) return { ok: false, reason: "diff needs a session id" };
	let opened: ReturnType<typeof sessions.open>;
	try {
		opened = sessions.open(id);
	} catch (error) {
		return { ok: false, reason: error instanceof Error ? error.message : String(error) };
	}
	const written = writtenPaths(opened.meta.worktree, opened.items);
	if (written.length === 0) {
		return { ok: false, reason: "the last finished turn wrote no files" };
	}
	const raw = text(args, "path");
	if (raw) {
		const path = diffPath(opened.meta.worktree, raw);
		if (!path.ok) return path;
		if (!written.includes(path.path)) {
			return { ok: false, reason: `path "${raw}" was not written in the last finished turn` };
		}
		return await fileDiff(opened.meta.worktree, raw);
	}
	const results = await Promise.all(
		written.map(async (path) => await fileDiff(opened.meta.worktree, path)),
	);
	return mergeDiffs(results);
}
