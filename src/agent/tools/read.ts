/** read: bounded text read with a 1-based line range, confined to the session worktree. */
import { readFileSync } from "node:fs";
import { answer, argsOf, cutNote, exists, inside, intArg, isDir, refuse } from "./fs-shared.ts";
import type { ToolRegistry } from "./registry.ts";
import type { ToolInfo } from "./types.ts";

const MAX_CHARS = 20000;
const DEFAULT_LIMIT = 200;

export const readTool: ToolInfo = {
	name: "read",
	description: "Read a text file inside the session worktree. offset/limit are 1-based line numbers; output is capped at 20000 characters.",
	needsApproval: false,
	target: (args) => (typeof args.path === "string" ? args.path : undefined),
	parameters: {
		type: "object",
		properties: {
			path: { type: "string", description: "File path, relative to the worktree or absolute inside it." },
			offset: { type: "integer", minimum: 1, description: "First line to return (1-based, default 1)." },
			limit: { type: "integer", minimum: 1, description: "Maximum number of lines (default 200)." },
		},
		required: ["path"],
		additionalProperties: false,
	},
	execute: (call, ctx) => {
		const args = argsOf(call.args);
		if (!args) return refuse("tool arguments must be a JSON object");
		const loc = inside(ctx.worktree, args.path);
		if (!loc.ok) return refuse(loc.reason);
		if (!exists(loc.path)) return refuse(`path "${loc.raw}" does not exist`);
		if (isDir(loc.path)) return refuse(`path "${loc.raw}" is not a file`);
		const offset = intArg(args, "offset", 1);
		if (offset === undefined) return refuse("offset must be a positive integer");
		const limit = intArg(args, "limit", DEFAULT_LIMIT);
		if (limit === undefined) return refuse("limit must be a positive integer");
		let text: string;
		try {
			text = readFileSync(loc.path, "utf8");
		} catch (error) {
			return refuse(`path "${loc.raw}" could not be read: ${error instanceof Error ? error.message : String(error)}`);
		}
		const lines = text.split(/\r?\n/);
		if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
		const start = offset - 1;
		const slice = lines.slice(start, start + limit);
		let content = slice.join("\n");
		let note: string | undefined;
		if (content.length > MAX_CHARS) {
			const kept = content.slice(0, MAX_CHARS);
			note = cutNote("read", MAX_CHARS, content.length - kept.length, "characters");
			content = kept;
		}
		return answer({
			ok: true,
			path: loc.raw,
			startLine: start + 1,
			endLine: start + slice.length,
			totalLines: lines.length,
			content,
			truncated: note !== undefined,
			note,
		});
	},
};

export function register(registry: ToolRegistry): void {
	registry.register(readTool);
}
