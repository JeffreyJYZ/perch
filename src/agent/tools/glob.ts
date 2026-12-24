/** glob: ignore-aware, sorted file discovery inside the session worktree. No shell. */
import { answer, argsOf, cutNote, globToRegExp, inside, refuse, walkFiles } from "./fs-shared.ts";
import type { ToolRegistry } from "./registry.ts";
import type { ToolInfo } from "./types.ts";

const MAX_PATHS = 500;

export const globTool: ToolInfo = {
	name: "glob",
	description: "List worktree files matching a glob (*, **, ?) in sorted order. Patterns and results are relative to the search root (the worktree by default). Skips .git, node_modules, build dirs and symlinks; output capped at 500 paths.",
	needsApproval: false,
	target: (args) => (typeof args.path === "string" ? args.path : undefined),
	parameters: {
		type: "object",
		properties: {
			pattern: { type: "string", description: "Glob matched against paths relative to the search root." },
			path: { type: "string", description: "Search root inside the worktree (default the worktree root)." },
		},
		required: ["pattern"],
		additionalProperties: false,
	},
	execute: (call, ctx) => {
		const args = argsOf(call.args);
		if (!args) return refuse("tool arguments must be a JSON object");
		if (typeof args.pattern !== "string" || args.pattern === "") return refuse("pattern must be a non-empty string");
		let matcher: RegExp;
		try {
			matcher = globToRegExp(args.pattern);
		} catch (error) {
			return refuse(`invalid pattern "${args.pattern}": ${error instanceof Error ? error.message : String(error)}`);
		}
		const loc = inside(ctx.worktree, args.path ?? ".");
		if (!loc.ok) return refuse(loc.reason);
		const all = walkFiles(loc.path, loc.path).filter((path) => matcher.test(path));
		let note: string | undefined;
		let paths = all;
		if (all.length > MAX_PATHS) {
			paths = all.slice(0, MAX_PATHS);
			note = cutNote("glob", MAX_PATHS, all.length - paths.length, "paths");
		}
		return answer({ ok: true, paths, total: all.length, truncated: note !== undefined, note });
	},
};

export function register(registry: ToolRegistry): void {
	registry.register(globTool);
}
