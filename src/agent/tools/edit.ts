/** edit: exact-string replace that must match exactly once, confined to the session worktree. */
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { answer, argsOf, exists, inside, isDir, plural, refuse } from "./fs-shared.ts";
import type { ToolRegistry } from "./registry.ts";
import type { ToolInfo } from "./types.ts";

export const editTool: ToolInfo = {
	name: "edit",
	description: "Replace an exact string in one worktree file. Refuses unless the old string matches exactly once.",
	needsApproval: true,
	target: (args) => (typeof args.path === "string" ? args.path : undefined),
	preview: (args) => (typeof args.path === "string" ? `edit ${args.path}: ${String(args.old ?? "").slice(0, 200)}` : undefined),
	parameters: {
		type: "object",
		properties: {
			path: { type: "string", description: "File path, relative to the worktree or absolute inside it." },
			old: { type: "string", description: "Exact text to find; literal, not a regular expression." },
			new: { type: "string", description: "Exact replacement text; may be empty." },
		},
		required: ["path", "old", "new"],
		additionalProperties: false,
	},
	execute: async (call, ctx) => {
		const args = argsOf(call.args);
		if (!args) return refuse("tool arguments must be a JSON object");
		const loc = inside(ctx.worktree, args.path);
		if (!loc.ok) return refuse(loc.reason);
		if (!exists(loc.path)) return refuse(`path "${loc.raw}" does not exist`);
		if (isDir(loc.path)) return refuse(`path "${loc.raw}" is not a file`);
		if (typeof args.old !== "string" || args.old === "") return refuse("old must be a non-empty string");
		if (typeof args.new !== "string") return refuse("new must be a string");
		const oldText = args.old;
		const newText = args.new;
		let text: string;
		try {
			text = readFileSync(loc.path, "utf8");
		} catch (error) {
			return refuse(`path "${loc.raw}" could not be read: ${error instanceof Error ? error.message : String(error)}`);
		}
		const count = text.split(oldText).length - 1;
		if (count !== 1) {
			return refuse(`old string matched ${plural(count, "time")} in "${loc.raw}"; expected exactly 1`);
		}
		try {
			// Function replacement keeps "$&", "$1" and friends literal.
			await writeFile(loc.path, text.replace(oldText, () => newText), "utf8");
		} catch (error) {
			return refuse(`path "${loc.raw}" could not be written: ${error instanceof Error ? error.message : String(error)}`);
		}
		return answer({ ok: true, path: loc.raw, replaced: 1, bytes: Buffer.byteLength(newText, "utf8") });
	},
};

export function register(registry: ToolRegistry): void {
	registry.register(editTool);
}
