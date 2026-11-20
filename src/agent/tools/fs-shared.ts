/** Shared confinement, caps and ignore-walk for the fs lane. No shell, no network. */
import { existsSync, lstatSync, readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { ToolResult } from "./types.ts";

export interface Located {
	ok: true;
	/** Absolute, symlink-resolved path (may not exist for a write). */
	path: string;
	/** The worktree root, realpath-resolved. */
	root: string;
	/** The argument as the model wrote it, for refusals and cards. */
	raw: string;
}
export interface Refused {
	ok: false;
	reason: string;
}
export type LocatedPath = Located | Refused;

function outside(root: string, target: string): boolean {
	const rel = relative(root, target);
	return rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}

/** Nearest existing ancestor is realpath'd so a symlink to outside is caught even for new files. */
function realNearest(target: string): string {
	let cursor = target;
	while (!existsSync(cursor)) {
		const parent = resolve(cursor, "..");
		if (parent === cursor) break;
		cursor = parent;
	}
	return realpathSync(cursor) + target.slice(cursor.length);
}

export function inside(worktree: string, raw: unknown): LocatedPath {
	if (typeof raw !== "string" || raw.trim() === "") {
		return { ok: false, reason: "path must be a non-empty string" };
	}
	let root: string;
	try {
		root = realpathSync(worktree);
	} catch {
		return { ok: false, reason: `refusing path "${raw}": worktree is unavailable` };
	}
	const candidate = isAbsolute(raw) ? resolve(raw) : resolve(root, raw);
	if (outside(root, candidate)) {
		return { ok: false, reason: `refusing path "${raw}": resolves outside worktree` };
	}
	let real: string;
	try {
		real = realNearest(candidate);
	} catch {
		return { ok: false, reason: `refusing path "${raw}": worktree is unavailable` };
	}
	if (outside(root, real)) {
		return { ok: false, reason: `refusing path "${raw}": symlink resolves outside worktree` };
	}
	return { ok: true, path: candidate, root, raw };
}

export function isDir(path: string): boolean {
	try {
		return lstatSync(path).isDirectory();
	} catch {
		return false;
	}
}

export function exists(path: string): boolean {
	return existsSync(path);
}

/** JSON string results: a refusal is data, never a thrown exception. */
export function refuse(reason: string): ToolResult {
	return { output: JSON.stringify({ ok: false, reason }), failed: true };
}

export function answer(value: Record<string, unknown>): ToolResult {
	return { output: JSON.stringify(value) };
}

export function argsOf(raw: string): Record<string, unknown> | undefined {
	try {
		if (raw.trim() === "") return {};
		const value: unknown = JSON.parse(raw);
		if (typeof value === "object" && value !== null && !Array.isArray(value)) {
			return value as Record<string, unknown>;
		}
	} catch {
		/* malformed JSON is a refusal below */
	}
	return undefined;
}

/** Positive integers only; undefined means the argument was absent. */
export function intArg(args: Record<string, unknown>, key: string, fallback: number): number | undefined {
	if (!(key in args)) return fallback;
	const value = args[key];
	if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return undefined;
	return value;
}

export function cutNote(kind: string, cap: number, omitted: number, unit: string): string {
	return `${kind} capped at ${cap} ${unit}: ${omitted} ${unit} omitted`;
}

export function plural(n: number, word: string): string {
	return `${n} ${word}${n === 1 ? "" : "s"}`;
}

const IGNORE_DIRS = new Set([".git", "node_modules", "dist", "build", "target", ".next", ".turbo", "coverage"]);
const IGNORE_FILES = new Set([".DS_Store"]);

/** Ignore-aware, symlink-free walk. Paths come back relative to root with "/" separators. */
export function walkFiles(base: string, root: string): string[] {
	const files: string[] = [];
	if (!isDir(base)) {
		if (exists(base)) files.push(relative(root, base).split(sep).join("/"));
		return files.sort();
	}
	const stack = [base];
	while (stack.length > 0) {
		const dir = stack.pop() as string;
		let entries;
		try {
			entries = readdirSync(dir, { withFileTypes: true });
		} catch {
			continue;
		}
		entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
		for (const entry of entries) {
			const abs = join(dir, entry.name);
			if (entry.isSymbolicLink() || IGNORE_DIRS.has(entry.name) || IGNORE_FILES.has(entry.name)) continue;
			if (entry.isDirectory()) stack.push(abs);
			else if (entry.isFile()) files.push(relative(root, abs).split(sep).join("/"));
		}
	}
	return files.sort();
}

export function globToRegExp(pattern: string): RegExp {
	let source = "^";
	for (let i = 0; i < pattern.length; i++) {
		const char = pattern[i] as string;
		if (char === "*") {
			if (pattern[i + 1] === "*") {
				i++;
				if (pattern[i + 1] === "/") {
					i++;
					source += "(?:.*/)?";
				} else source += ".*";
			} else source += "[^/]*";
		} else if (char === "?") source += "[^/]";
		else source += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}
	return new RegExp(`${source}$`);
}
