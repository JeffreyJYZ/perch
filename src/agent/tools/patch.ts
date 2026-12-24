/** Atomic unified-diff apply: parse and match every hunk in memory, write only when all land. */
import { existsSync } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { answer, message, refuse, worktreeDir } from "./exec-support.ts";
import { type PatchFile, PatchParseError, parsePatch } from "./patch-parse.ts";
import { type Change, plan } from "./patch-plan.ts";
import type { ToolRegistry } from "./registry.ts";
import {
	parseArgs,
	type ToolCall,
	type ToolContext,
	type ToolInfo,
	type ToolResult,
} from "./types.ts";

/** Temp-file + rename per file, with rollback of every earlier file on any write failure. */
async function writeAll(changes: Change[]): Promise<string | undefined> {
	const written: Change[] = [];
	for (const change of changes) {
		let tmp: string | undefined;
		try {
			if (!existsSync(dirname(change.abs))) {
				return `patch refused: parent directory of ${change.rel} does not exist; no files changed`;
			}
			if (change.action === "deleted") {
				await rm(change.abs, { force: true });
			} else {
				tmp = `${change.abs}.patch-${process.pid}-${Math.random().toString(36).slice(2)}`;
				await Bun.write(tmp, change.content);
				await rename(tmp, change.abs);
				tmp = undefined;
			}
			written.push(change);
		} catch (error) {
			if (tmp) await rm(tmp, { force: true }).catch(() => {});
			for (const done of written.reverse()) {
				try {
					if (done.original === undefined) {
						await rm(done.abs, { force: true });
					} else {
						await Bun.write(done.abs, done.original);
					}
				} catch {
					// rollback is best effort
				}
			}
			return `patch refused: write failed for ${change.rel}: ${message(error)}; no files changed`;
		}
	}
	return undefined;
}

async function execute(call: ToolCall, ctx: ToolContext): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("patch arguments must be a JSON object");
	}
	const diff = args.diff;
	if (typeof diff !== "string" || diff.trim() === "")
		return refuse("patch needs a unified diff string");
	const root = worktreeDir(ctx.worktree);
	if (!root) return refuse("patch needs an existing worktree directory");
	if (ctx.signal.aborted) return refuse("patch cancelled");

	let files: PatchFile[];
	try {
		files = parsePatch(diff);
	} catch (error) {
		return refuse(
			error instanceof PatchParseError
				? error.message
				: `patch refused: ${message(error)}`,
		);
	}
	const changes: Change[] = [];
	const seen = new Set<string>();
	for (const file of files) {
		if (seen.has(file.path)) {
			return refuse(
				`patch refused: duplicate path ${file.path}; no files changed`,
			);
		}
		seen.add(file.path);
		const planned = await plan(file, root);
		if (planned.reason) return refuse(planned.reason);
		if (planned.change) changes.push(planned.change);
	}
	const failure = await writeAll(changes);
	if (failure) return refuse(failure);
	const listed = changes
		.slice(0, 100)
		.map((c) => ({ path: c.rel, action: c.action, hunks: c.hunks }));
	return answer({
		ok: true,
		applied: changes.length,
		files: listed,
		...(changes.length > listed.length
			? {
					truncated: {
						omitted: changes.length - listed.length,
						unit: "files",
					},
				}
			: {}),
	});
}

export const patchTool: ToolInfo = {
	name: "patch",
	description:
		"Apply a unified diff atomically: every file and hunk is parsed and matched before any write, so a partial apply is impossible. Creates, updates and deletes files inside the worktree.",
	parameters: {
		type: "object",
		properties: {
			diff: {
				type: "string",
				description:
					"Unified diff; a/ and b/ path prefixes are optional.",
			},
		},
		required: ["diff"],
		additionalProperties: false,
	},
	needsApproval: true,
	target: (args) => {
		const diff = args.diff;
		if (typeof diff !== "string") return undefined;
		return (
			/^\+\+\+ (.+)$/m.exec(diff)?.[1]?.replace(/^[ab]\//, "") ??
			undefined
		);
	},
	preview: (args) => (typeof args.diff === "string" ? args.diff : undefined),
	execute,
};

export function register(registry: ToolRegistry): void {
	registry.register(patchTool);
}
