/** write: create or overwrite one text file, confined to the session worktree. */
import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { answer, argsOf, exists, inside, isDir, refuse } from "./fs-shared.ts";
import type { ToolRegistry } from "./registry.ts";
import type { ToolInfo } from "./types.ts";

export const writeTool: ToolInfo = {
	name: "write",
	description: "Create or overwrite a text file inside the session worktree. Parent directories are created.",
	needsApproval: true,
	target: (args) => (typeof args.path === "string" ? args.path : undefined),
	preview: (args) => (typeof args.contents === "string" ? args.contents.slice(0, 600) : undefined),
	parameters: {
		type: "object",
		properties: {
			path: { type: "string", description: "File path, relative to the worktree or absolute inside it." },
			contents: { type: "string", description: "Exact text to write; overwrites an existing file." },
		},
		required: ["path", "contents"],
		additionalProperties: false,
	},
	execute: async (call, ctx) => {
		const args = argsOf(call.args);
		if (!args) return refuse("tool arguments must be a JSON object");
		const loc = inside(ctx.worktree, args.path);
		if (!loc.ok) return refuse(loc.reason);
		if (typeof args.contents !== "string") return refuse("contents must be a string");
		if (exists(loc.path) && isDir(loc.path)) return refuse(`path "${loc.raw}" is a directory`);
		const existed = exists(loc.path);
		try {
			await mkdir(dirname(loc.path), { recursive: true });
			// A parent created a moment ago must still resolve inside the worktree.
			const recheck = inside(ctx.worktree, loc.raw);
			if (!recheck.ok) return refuse(recheck.reason);
			await writeFile(loc.path, args.contents, "utf8");
			const info = await stat(loc.path);
			return answer({ ok: true, path: loc.raw, created: !existed, bytes: info.size });
		} catch (error) {
			return refuse(`path "${loc.raw}" could not be written: ${error instanceof Error ? error.message : String(error)}`);
		}
	},
};

export function register(registry: ToolRegistry): void {
	registry.register(writeTool);
}
