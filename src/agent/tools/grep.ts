/** grep: regex search over worktree text files, in-process through the ignore walker. No shell. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { answer, argsOf, cutNote, inside, refuse, walkFiles } from "./fs-shared.ts";
import type { ToolRegistry } from "./registry.ts";
import type { ToolInfo } from "./types.ts";

const MAX_MATCHES = 200;
const MAX_LINE = 240;

interface Match {
	path: string;
	line: number;
	text: string;
}

export const grepTool: ToolInfo = {
	name: "grep",
	description: "Search worktree text files with a JavaScript regular expression. Returns path, 1-based line number and line text, capped at 200 matches and 240 characters per line. Optional path narrows the search root.",
	needsApproval: false,
	target: (args) => (typeof args.path === "string" ? args.path : undefined),
	parameters: {
		type: "object",
		properties: {
			pattern: { type: "string", description: "Regular expression source matched against each line." },
			path: { type: "string", description: "File or directory inside the worktree (default the worktree root)." },
		},
		required: ["pattern"],
		additionalProperties: false,
	},
	execute: (call, ctx) => {
		const args = argsOf(call.args);
		if (!args) return refuse("tool arguments must be a JSON object");
		if (typeof args.pattern !== "string" || args.pattern === "") return refuse("pattern must be a non-empty string");
		let re: RegExp;
		try {
			re = new RegExp(args.pattern);
		} catch (error) {
			return refuse(`invalid pattern "${args.pattern}": ${error instanceof Error ? error.message : String(error)}`);
		}
		const loc = inside(ctx.worktree, args.path ?? ".");
		if (!loc.ok) return refuse(loc.reason);
		const files = walkFiles(loc.path, loc.root);
		const matches: Match[] = [];
		for (const file of files) {
			let text: string;
			try {
				text = readFileSync(join(loc.root, file), "utf8");
			} catch {
				continue;
			}
			if (text.includes("\0")) continue; // skip binary
			const lines = text.split(/\r?\n/);
			for (let i = 0; i < lines.length; i++) {
				const line = lines[i] as string;
				if (!re.test(line)) continue;
				const shown = line.length > MAX_LINE
					? `${line.slice(0, MAX_LINE)}… [+${line.length - MAX_LINE} chars]`
					: line;
				matches.push({ path: file, line: i + 1, text: shown });
			}
		}
		let note: string | undefined;
		let kept = matches;
		if (matches.length > MAX_MATCHES) {
			kept = matches.slice(0, MAX_MATCHES);
			note = cutNote("grep", MAX_MATCHES, matches.length - kept.length, "matches");
		}
		return answer({
			ok: true,
			matches: kept,
			total: matches.length,
			filesSearched: files.length,
			truncated: note !== undefined,
			note,
		});
	},
};

export function register(registry: ToolRegistry): void {
	registry.register(grepTool);
}
