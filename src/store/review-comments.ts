// Review comments. One JSON file per session under <dataDir>/review/<session>.json,
// keyed by worktree-relative path. A whole-file atomic replace keeps a crash from
// leaving a half comment file; a corrupt read is no comments, never a boot error.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileExists, getDataDir, writeJsonAtomic } from "./paths.ts";

export interface ReviewComment {
	text: string;
	at: number;
}

export type CommentMap = Record<string, ReviewComment[]>;

export const reviewDir = (): string => join(getDataDir(), "review");
export const reviewPath = (id: string): string => join(reviewDir(), `${id}.json`);

function comment(value: unknown): ReviewComment | undefined {
	if (value === null || typeof value !== "object") return undefined;
	const entry = value as Record<string, unknown>;
	if (typeof entry.text !== "string" || typeof entry.at !== "number") return undefined;
	return { text: entry.text, at: entry.at };
}

/** Read one session's map; a missing, corrupt or wrong-shaped file reads as empty. */
export function readComments(id: string): CommentMap {
	const path = reviewPath(id);
	if (!fileExists(path)) return {};
	try {
		const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
		if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return {};
		const out: CommentMap = {};
		for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
			if (!Array.isArray(value)) continue;
			const kept = value.map(comment).filter((item): item is ReviewComment => item !== undefined);
			if (kept.length) out[key] = kept;
		}
		return out;
	} catch {
		return {};
	}
}

export function writeComments(id: string, map: CommentMap): void {
	writeJsonAtomic(reviewPath(id), map);
}

/** Append one comment; the returned list is what the pane redraws. */
export function addComment(id: string, path: string, text: string, at: number): ReviewComment[] {
	const map = readComments(id);
	const list = [...(map[path] ?? []), { text, at }];
	map[path] = list;
	writeComments(id, map);
	return list;
}

/** Remove the comment at one timestamp; removing an absent one is a no-op. */
export function removeComment(id: string, path: string, at: number): ReviewComment[] {
	const map = readComments(id);
	const list = (map[path] ?? []).filter((item) => item.at !== at);
	if (list.length) map[path] = list;
	else delete map[path];
	writeComments(id, map);
	return list;
}

/** A reopened pane reads the same file back, so persistence is one disk round trip. */
export function listComments(id: string, path: string): ReviewComment[] {
	return readComments(id)[path] ?? [];
}
