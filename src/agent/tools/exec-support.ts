/** Shared result/cap/path helpers for the two exec tools. No I/O outside the worktree. */
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, resolve, sep } from "node:path";
import type { ToolResult } from "./types.ts";

export const DEFAULT_MAX_OUTPUT = 8000;
export const MAX_OUTPUT_CEILING = 100_000;

export function answer(value: unknown, failed = false): ToolResult {
	return failed
		? { output: JSON.stringify(value), failed: true }
		: { output: JSON.stringify(value) };
}

export function refuse(reason: string): ToolResult {
	return answer({ ok: false, reason }, true);
}

export interface Bounded {
	text: string;
	truncated?: { kept: number; removed: number; unit: "characters" };
}

/** A cut is named in-band, so a model cannot mistake a truncated answer for the whole answer. */
export function bound(text: string, max: number): Bounded {
	if (text.length <= max) return { text };
	const removed = text.length - max;
	return {
		text: `${text.slice(0, max)}\n[truncated ${removed} characters of output; kept ${max}]`,
		truncated: { kept: max, removed, unit: "characters" },
	};
}

export function worktreeDir(worktree: string | undefined): string | undefined {
	if (typeof worktree !== "string" || worktree.trim() === "")
		return undefined;
	try {
		const abs = resolve(worktree);
		return statSync(abs).isDirectory() ? realpathSync(abs) : undefined;
	} catch {
		return undefined;
	}
}

export function inside(root: string, path: string): boolean {
	return path === root || path.startsWith(root + sep);
}

/** Resolve a diff path under root, refusing absolute paths, `..` and symlink walks out. */
export function safePath(
	root: string,
	rel: string,
): { path?: string; reason?: string } {
	if (isAbsolute(rel) || rel.split(/[\\/]/).includes("..")) {
		return { reason: `patch refused: ${rel} is outside the worktree` };
	}
	const abs = resolve(root, rel);
	if (!inside(root, abs))
		return { reason: `patch refused: ${rel} is outside the worktree` };
	try {
		let probe = abs;
		while (!existsSync(probe)) {
			const parent = dirname(probe);
			if (parent === probe) break;
			probe = parent;
		}
		if (!inside(root, realpathSync(probe))) {
			return {
				reason: `patch refused: ${rel} escapes the worktree through a symlink`,
			};
		}
	} catch {
		return {
			reason: `patch refused: ${rel} escapes the worktree through a symlink`,
		};
	}
	return { path: abs };
}

export function message(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
