/**
 * The restore set is the files the last finished turn wrote, read from the session's own items.
 * A finished turn ends at an assistant message, so the last two assistant items bracket it.
 * `git status` is deliberately not consulted: it also shows the person's own edits.
 */
import type { Item } from "../../protocol.ts";
import { diffPath } from "./diff.ts";

const WRITERS = new Set(["write", "edit", "patch"]);

/** Worktree-relative paths the bracketed turn wrote, in order and without duplicates. */
export function writtenPaths(worktree: string, items: Item[]): string[] {
	const endings: number[] = [];
	for (let index = 0; index < items.length; index += 1) {
		if (items[index]?.kind === "assistant") endings.push(index);
	}
	if (endings.length < 2) return [];
	const from = endings[endings.length - 2] as number;
	const to = endings[endings.length - 1] as number;
	const paths: string[] = [];
	for (let index = from + 1; index <= to; index += 1) {
		const item = items[index];
		if (item?.kind !== "tool" || !WRITERS.has(item.name) || item.status !== "ok") continue;
		if (typeof item.target !== "string") continue;
		const found = diffPath(worktree, item.target);
		if (!found.ok || paths.includes(found.path)) continue;
		paths.push(found.path);
	}
	return paths;
}
