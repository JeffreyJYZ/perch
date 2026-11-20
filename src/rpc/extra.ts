// Page commands from the sessions and jobs lanes, kept out of rpc.ts so the
// registration loop there stays the single place COMMANDS is enforced.

import { ask } from "../agent/ask.ts";
import type { AgentLoop } from "../agent/loop.ts";
import type { Wire } from "../agent/provider.ts";
import { jobsCommand } from "../agent/jobs/page.ts";
import { COMMANDS } from "../protocol.ts";
import { forkSession, openWithSeq } from "../store/fork.ts";
import { fileList, fileRead } from "./files.ts";
import {
	exportSession,
	moveSession,
	stats as sessionStats,
	type ExportFormat,
} from "../store/export.ts";
import { importSession } from "../store/import.ts";
import * as unread from "../store/unread.ts";
import * as goal from "../store/goal.ts";

/** Command names whose handlers live in this module or in allHandlers, not the inline literal. */
export type DelegatedCommands = Exclude<
	(typeof COMMANDS)[number],
	| "compact"
	| "undo"
	| "redo"
	| "session.open"
	| "session.fork"
	| "session.export"
	| "session.import"
	| "session.stats"
	| "session.move"
	| "file.list"
	| "file.read"
	| "jobs"
	| "unread.list"
	| "unread.seen"
	| "session.goal"
	| "ask"
>;

type Args = Record<string, unknown>;
type Handler = (args: Args) => unknown | Promise<unknown>;
/** Exactly the names this module provides; compact, undo and redo stay in rpc.ts. */
type ExtraNames = Exclude<
	(typeof COMMANDS)[number],
	DelegatedCommands | "compact" | "undo" | "redo"
>;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

/** Handlers whose behaviour other lanes own; the page still needs COMMANDS entries. */
export function extraCommands(
	loop: Pick<AgentLoop, "running" | "queueItems">,
	wire: () => Wire,
): Record<ExtraNames, Handler> {
	return {
		// Each item carries its log seq, so a message's Fork button can cut there.
		// The queue rides along, so a reopened session draws the strip without a poll.
		"session.open": (args) => {
			const id = text(args, "id");
			return { ...openWithSeq(id), queue: loop.queueItems(id) };
		},
		"session.fork": (args) =>
			forkSession(text(args, "id"), args.seq, (id) => loop.running(id)),
		"session.export": (args) =>
			exportSession(text(args, "id"), text(args, "format") as ExportFormat),
		"session.import": (args) => importSession(text(args, "path")),
		"session.stats": (args) => sessionStats(text(args, "id")),
		"session.move": (args) => {
			const id = text(args, "id");
			return moveSession(id, text(args, "worktree"), loop.running(id));
		},
		"file.list": fileList,
		"file.read": fileRead,
		jobs: (args) => jobsCommand(args),
		"unread.list": () => unread.all(),
		"unread.seen": (args) => unread.markSeenTail(text(args, "id")),
		"session.goal": (args) => {
			const id = text(args, "id");
			if (!id) throw new Error("session.goal needs a session id");
			const op = text(args, "op");
			if (op === "set") {
				const value = text(args, "text").trim();
				if (!value) throw new Error("goal text is empty");
				return { ok: true, goal: goal.set(id, value) };
			}
			if (op === "clear") {
				goal.clear(id);
				return { ok: true, goal: null };
			}
			return { ok: true, goal: goal.get(id) ?? null };
		},
		// The side question never emits an item or appends to the log; ask() owns the one call.
		ask: (args) => ask({ id: text(args, "id"), text: text(args, "text"), wire }),
	};
}
