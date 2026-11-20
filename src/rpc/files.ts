// The two file commands, kept out of rpc.ts so that file stays a registry.
// A refusal is a typed value, not a throw: the tree draws the sentence in its own
// note instead of letting the page's invoke() drop a note into the transcript.
import { listFiles, readFile } from "../files.ts";

export type Args = Record<string, unknown>;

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
