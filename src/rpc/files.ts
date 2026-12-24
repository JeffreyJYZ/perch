// The file commands, kept out of rpc.ts so that file stays a registry.
// A refusal is a typed value, not a throw: the tree draws the sentence in its own
// note instead of letting the page's invoke() drop a note into the transcript.
import { realpathSync } from "node:fs";
import { walkFiles } from "../agent/tools/fs-shared.ts";
import { listFiles, readFile } from "../files.ts";
import { readMeta } from "../store/session-files.ts";

export type Args = Record<string, unknown>;
export const SEARCH_CAP = 20;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

function attempt(work: () => unknown): unknown {
	try {
		return work();
	} catch (error) {
		return { ok: false, reason: error instanceof Error ? error.message : String(error) };
	}
}

export function fileList(args: Args): unknown {
	return attempt(() => listFiles(text(args, "id"), text(args, "path"), args.showHidden === true));
}

export function fileRead(args: Args): unknown {
	return attempt(() => readFile(text(args, "id"), text(args, "path")));
}

/** Ignore-aware path search over the session's worktree. The shared walker is the only one. */
export function filesSearch(args: Args): unknown {
	return attempt(() => {
		const id = text(args, "id");
		if (!id) throw new Error("files.search needs a session id");
		// readMeta refuses an unknown id before any walk; no log replay is needed here.
		const root = realpathSync(readMeta(id).worktree);
		const query = text(args, "query").toLowerCase();
		const requested = args.limit;
		const limit =
			typeof requested === "number" && Number.isInteger(requested) && requested >= 1
				? Math.min(requested, SEARCH_CAP)
				: SEARCH_CAP;
		const paths = walkFiles(root, root)
			.filter((path) => path.toLowerCase().includes(query))
			.slice(0, limit);
		return { ok: true, paths };
	});
}
