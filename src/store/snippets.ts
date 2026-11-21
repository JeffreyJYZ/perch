// Saved prompt snippets. One JSON file under <dataDir>, mode 0600, whole-file
// atomic replace. A snippet holds prompt text only — never a key, token or other
// credential — and dispatch logs argument names only, so text never reaches a log.

import {
	chmodSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { getDataDir } from "./paths.ts";

const MODE = 0o600;

/** Named caps, enforced on save and on read so a hand-edited file cannot grow them. */
export const SNIPPET_TEXT_LIMIT = 4000;
export const SNIPPET_NAME_LIMIT = 80;

export const NEEDS_NAME = "snippets.save needs a name";
export const NEEDS_TEXT = "snippets.save needs text";
export const NAME_TOO_LONG = `snippet name is capped at ${SNIPPET_NAME_LIMIT} characters`;
export const TEXT_TOO_LONG = `snippet text is capped at ${SNIPPET_TEXT_LIMIT} characters`;
export const REMOVE_NEEDS_NAME = "snippets.remove needs a name";

export interface Snippet {
	name: string;
	text: string;
	at: number;
}

export interface SaveResult {
	list: Snippet[];
	replaced: boolean;
}

export function snippetsPath(): string {
	return join(getDataDir(), "snippets.json");
}

function valid(entry: unknown): Snippet | undefined {
	if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return undefined;
	const value = entry as Record<string, unknown>;
	if (typeof value.name !== "string" || !value.name || value.name.length > SNIPPET_NAME_LIMIT) {
		return undefined;
	}
	if (typeof value.text !== "string" || !value.text || value.text.length > SNIPPET_TEXT_LIMIT) {
		return undefined;
	}
	if (typeof value.at !== "number" || !Number.isFinite(value.at)) return undefined;
	return { name: value.name, text: value.text, at: value.at };
}

function ordered(list: Snippet[]): Snippet[] {
	return list.sort((a, b) => a.name.localeCompare(b.name));
}

/** Missing, corrupt or wrong-shaped file reads as no snippets, never a boot error. */
export function readSnippets(): Snippet[] {
	try {
		const raw: unknown = JSON.parse(readFileSync(snippetsPath(), "utf8"));
		if (!Array.isArray(raw)) return [];
		const seen = new Set<string>();
		const kept: Snippet[] = [];
		for (const item of raw) {
			const entry = valid(item);
			if (!entry || seen.has(entry.name)) continue;
			seen.add(entry.name);
			kept.push(entry);
		}
		return ordered(kept);
	} catch {
		return [];
	}
}

/** Same-dir temp then rename, pinned to 0600 before and after the swap. */
function writeSnippets(list: Snippet[]): void {
	const path = snippetsPath();
	mkdirSync(dirname(path), { recursive: true });
	const tmp = `${path}.${process.pid}.tmp`;
	try {
		writeFileSync(tmp, `${JSON.stringify(list, null, 2)}\n`, { encoding: "utf8", mode: MODE });
		chmodSync(tmp, MODE);
		renameSync(tmp, path);
		chmodSync(path, MODE);
	} finally {
		// A rename removes tmp; a crash before it leaves a same-mode temp to sweep.
		try {
			rmSync(tmp, { force: true });
		} catch {
			// Cleanup is best effort; the primary write already reported its outcome.
		}
	}
}

export function listSnippets(): Snippet[] {
	return readSnippets();
}

/** Upsert by exact name: a duplicate is replaced, so names stay unique. */
export function saveSnippet(name: string, text: string, at = Date.now()): SaveResult {
	const clean = name.trim();
	if (!clean) throw new Error(NEEDS_NAME);
	if (clean.length > SNIPPET_NAME_LIMIT) throw new Error(NAME_TOO_LONG);
	if (!text) throw new Error(NEEDS_TEXT);
	if (text.length > SNIPPET_TEXT_LIMIT) throw new Error(TEXT_TOO_LONG);
	const list = readSnippets();
	const replaced = list.some((entry) => entry.name === clean);
	const next = ordered([...list.filter((entry) => entry.name !== clean), { name: clean, text, at }]);
	writeSnippets(next);
	return { list: next, replaced };
}

/** Remove by exact name; removing an absent name is a no-op. */
export function removeSnippet(name: string): Snippet[] {
	const clean = name.trim();
	if (!clean) throw new Error(REMOVE_NEEDS_NAME);
	const next = readSnippets().filter((entry) => entry.name !== clean);
	writeSnippets(next);
	return next;
}
