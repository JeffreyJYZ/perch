// commands.search searches the app's own protocol names, not a second catalogue.
// Descriptions are verbatim slices of the doc block in protocol/commands.ts —
// never paraphrased or invented. A name with no prose there gets no description.
// A checked-in test proves every value below is a substring of that doc block.

import { COMMANDS } from "../protocol.ts";

/** Cap from the contract: at most twenty names, ever. */
export const SEARCH_CAP = 20;

/**
 * Verbatim prose from the protocol doc block, keyed by command name. Only names
 * whose doc bullet carries an em-dash explanation appear here; the rest are bare.
 */
export const DESCRIPTIONS: Record<string, string> = {
	"session.export": "markdown or json beside the log",
	"session.import": "reads a json export into a fresh session; never overwrites",
	"session.peek": "read-only hover preview",
	"session.fork": "a new session holding events up to that message",
	"about.get": "identity from `app.info()`, the model from one settings read; no identity string lives in the page",
	"config.reload":
		"runs the settings-save reconcile path once, re-reads the settings file and answers the server count; never restarts, never opens a window",
	"worktree.recent":
		"one entry per unique worktree from `sessions.list()`, newest session first, capped at 8; `at` is `updatedAt`",
	"worktree.branch":
		"short local branch names, current first, remainder sorted; refusals are one sentence and name the missing id or worktree",
	"worktree.checkout":
		"refuses a running turn, a name that is not a branch here, or uncommitted changes before it runs `git checkout`",
	"files.search":
		"ignore-aware walk of the session's worktree, case-insensitive substring on the relative path, capped at 20; refuses a missing session with `{ ok: false, reason }`",
	"ask": "one side completion with no history; the answer is a page note only, never a session item, so the next turn's request body carries none of it",
	"todo.list":
		"the model's todo map for the session's worktree; the page reads this one list and never keeps a copy of its own",
	"server.status": "enabled when server.json exists; the bearer token is never part of this answer",
	"projects.list": "the saved rail names and dot tokens; a missing or corrupt file reads as an empty map",
	"skills.list":
		"names sorted; `worktree` defaults to the app's own cwd when absent or not a string; a discovery failure refuses `skills.list needs a readable worktree`",
	"commands.search":
		"case-insensitive substring of these protocol names, sorted, capped at 20; an empty query returns the first 20 in declaration order; `description` is verbatim from this block where a name has one",
};

export interface CommandHit {
	name: string;
	description?: string;
}

export interface CommandSearchAnswer {
	ok: true;
	commands: CommandHit[];
}

/**
 * A non-empty query filters by case-insensitive substring, sorts the matches,
 * then caps them. An empty query keeps declaration order and takes the first 20.
 */
export function searchCommands(query: string): CommandSearchAnswer {
	const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
	const matched = needle
		? COMMANDS.filter((name) => name.toLowerCase().includes(needle)).slice().sort()
		: [...COMMANDS];
	const commands = matched.slice(0, SEARCH_CAP).map((name) => {
		const description = DESCRIPTIONS[name];
		return description ? { name, description } : { name };
	});
	return { ok: true, commands };
}
