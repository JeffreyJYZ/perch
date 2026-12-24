/** In-memory file planning for patch: no write happens until every hunk has matched. */
import { existsSync, statSync } from "node:fs";
import { message, safePath } from "./exec-support.ts";
import type { PatchFile } from "./patch-parse.ts";

export interface Change {
	rel: string;
	abs: string;
	action: PatchFile["action"];
	content: string;
	original?: string;
	hunks: number;
}

function linesOf(text: string): string[] {
	if (text === "") return [];
	const lines = text.split("\n");
	if (text.endsWith("\n")) lines.pop();
	return lines;
}

function joinLines(lines: string[], finalNewline: boolean): string {
	return lines.join("\n") + (finalNewline && lines.length > 0 ? "\n" : "");
}

/** Exact context match, starting at the hunk header's line and widening to survive offsets. */
function matchAt(
	lines: string[],
	oldLines: string[],
	expected: number,
): number {
	const start = Math.max(0, expected);
	for (let distance = 0; distance <= lines.length; distance++) {
		const candidates =
			distance === 0 ? [start] : [start - distance, start + distance];
		for (const at of candidates) {
			if (at < 0 || at + oldLines.length > lines.length) continue;
			let found = true;
			for (let k = 0; k < oldLines.length; k++) {
				if (lines[at + k] !== oldLines[k]) {
					found = false;
					break;
				}
			}
			if (found) return at;
		}
	}
	return -1;
}

export async function plan(
	file: PatchFile,
	root: string,
): Promise<{ change?: Change; reason?: string }> {
	const { path: abs, reason: pathReason } = safePath(root, file.path);
	if (!abs) return { reason: pathReason };
	const exists = existsSync(abs);
	if (file.action === "created" && exists) {
		return {
			reason: `patch refused: ${file.path} already exists; no files changed`,
		};
	}
	if (file.action !== "created" && !exists) {
		return {
			reason: `patch refused: ${file.path} does not exist; no files changed`,
		};
	}
	if (exists && !statSync(abs).isFile()) {
		return {
			reason: `patch refused: ${file.path} is not a file; no files changed`,
		};
	}
	let original: string | undefined;
	try {
		original = exists ? await Bun.file(abs).text() : undefined;
	} catch (error) {
		return {
			reason: `patch refused: could not read ${file.path}: ${message(error)}; no files changed`,
		};
	}
	const lines = linesOf(original ?? "");
	let finalNewline = original === undefined ? true : original.endsWith("\n");
	for (const hunk of file.hunks) {
		const oldLines = hunk.ops
			.filter((op) => op.sign !== "+")
			.map((op) => op.text);
		const at = matchAt(
			lines,
			oldLines,
			hunk.oldStart > 0 ? hunk.oldStart - 1 : 0,
		);
		if (at < 0) {
			return {
				reason: `patch refused: hunk ${hunk.n} of ${file.path} did not match; no files changed`,
			};
		}
		const newLines = hunk.ops
			.filter((op) => op.sign !== "-")
			.map((op) => op.text);
		lines.splice(at, oldLines.length, ...newLines);
		if (hunk.ops.some((op) => op.noNewline)) finalNewline = false;
	}
	return {
		change: {
			rel: file.path,
			abs,
			action: file.action,
			content: joinLines(lines, finalNewline),
			original,
			hunks: file.hunks.length,
		},
	};
}
