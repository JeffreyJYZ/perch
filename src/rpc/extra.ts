// Page commands from the sessions and jobs lanes, kept out of rpc.ts so the
// registration loop there stays the single place COMMANDS is enforced.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { app as crustApp } from "crust";
import { ask } from "../agent/ask.ts";
import { todoList } from "../agent/tools/todo.ts";
import type { AgentLoop } from "../agent/loop.ts";
import type { Wire } from "../agent/provider.ts";
import { jobsCommand } from "../agent/jobs/page.ts";
import { readMcpServers } from "../agent/mcp/config.ts";
import type { McpHost } from "../agent/mcp/host.ts";
import { COMMANDS } from "../protocol.ts";
import { worktreeBranch, worktreeCheckout } from "../git/branch.ts";
import { forkSession, openWithSeq } from "../store/fork.ts";
import { getDataDir } from "../store/paths.ts";
import { list as listSessions } from "../store/session.ts";
import { read as readSettings } from "../store/settings.ts";
import { fileCommands } from "./files-extra.ts";
import { serverCommands } from "./server-extra.ts";
import { sessionPeek } from "./session-peek.ts";
import { sessionContextCommand } from "./session-context.ts";
import { exportSession, moveSession, stats as sessionStats, type ExportFormat } from "../store/export.ts";
import { importSession } from "../store/import.ts";
import { readMeta } from "../store/session-files.ts";
import * as unread from "../store/unread.ts";
import { list as listProjects, save as saveProject } from "../store/projects.ts";
import { goalCommand } from "./goal-command.ts";
import { skillsCommand } from "./skills.ts";
import { searchCommands } from "./commands-search.ts";
import { reviewCommands } from "./review.ts";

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
	| "session.context"
	| "session.move"
	| "session.peek"
	| "file.list"
	| "file.read"
	| "files.search"
	| "jobs"
	| "unread.list"
	| "unread.seen"
	| "session.goal"
	| "todo.list"
	| "ask"
	| "about.get"
	| "config.reload"
	| "worktree.recent"
	| "worktree.branch"
	| "worktree.checkout" | "server.status" | "server.token"
	| "projects.list" | "projects.save" | "skills.list" | "commands.search"
	| "review.comments" | "git.status" | "git.init"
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

/** The crust package version as a string, read from the installed package, never pinned here. */
function crustVersion(): string {
	try {
		const root = new URL("./", import.meta.resolve("crust"));
		const pkg = new URL("../package.json", root);
		const parsed = JSON.parse(readFileSync(pkg, "utf8")) as { version?: string };
		return typeof parsed.version === "string" ? parsed.version : "unknown";
	} catch {
		return "unknown";
	}
}

interface AboutInfo {
	name: string;
	version: string;
	id: string;
	crustVersion: string;
	model: string;
	dataDir: string;
	logPath: string;
	cwd: string; // launch folder; onboarding's empty-recent fallback
}

/** One identity read plus one settings read; the page holds no identity constants. */
export function aboutInfo(): AboutInfo {
	// The local type shim predates crust's info(); the real app exposes it at runtime.
	const info = (crustApp as unknown as {
		info(): { id?: string; name?: string; version?: string };
	}).info();
	const dataDir = getDataDir();
	return {
		name: typeof info.name === "string" ? info.name : "",
		version: typeof info.version === "string" ? info.version : "",
		id: typeof info.id === "string" ? info.id : "",
		crustVersion: crustVersion(),
		model: readSettings().model,
		dataDir,
		logPath: join(dataDir, "logs", "app.jsonl"), // crust's logDirs writes here; keep the one formula.
		cwd: process.cwd(),
	};
}

/** Handlers whose behaviour other lanes own; the page still needs COMMANDS entries. */
export function extraCommands(
	loop: Pick<AgentLoop, "running" | "queueItems">,
	wire: () => Wire,
	mcp: Pick<McpHost, "reconcile">,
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
		// The in-memory last request; an unknown id answers empty, never a refusal.
		"session.context": (args) => sessionContextCommand(args),
		// The rail's hover preview: one log read, no write, no event.
		"session.peek": (args) => sessionPeek(text(args, "id")),
		"session.move": (args) => {
			const id = text(args, "id");
			return moveSession(id, text(args, "worktree"), loop.running(id));
		},
		// The New session picker reads this instead of the native folder dialog.
		// sessions.list() is newest-first, so the first session seen for a worktree
		// is its newest; `at` is the last activity, not the creation time.
		"worktree.recent": () => {
			const seen = new Set<string>();
			const entries: { worktree: string; title: string; at: number }[] = [];
			for (const session of listSessions()) {
				if (!session.worktree || seen.has(session.worktree)) continue;
				seen.add(session.worktree);
				entries.push({ worktree: session.worktree, title: session.title, at: session.updatedAt });
				if (entries.length === 8) break;
			}
			return { ok: true, entries };
		},
		"worktree.branch": (args) => worktreeBranch(text(args, "id")),
		"worktree.checkout": (args) =>
			worktreeCheckout(text(args, "id"), text(args, "branch"), loop.running(text(args, "id"))),
		...fileCommands,
		...serverCommands,
		jobs: (args) => jobsCommand(args),
		"unread.list": () => unread.all(),
		"unread.seen": (args) => unread.markSeenTail(text(args, "id")),
		"todo.list": (args) => {
			const id = text(args, "id");
			if (!id) throw new Error("todo.list needs a session id");
			let worktree = "";
			try {
				worktree = readMeta(id).worktree;
			} catch {
				throw new Error(`todo.list needs a known session: ${id}`);
			}
			return { ok: true, items: todoList(worktree) };
		},
		"session.goal": (args) => goalCommand(args),
		// The side question never emits an item or appends to the log; ask() owns the one call.
		ask: (args) => ask({ id: text(args, "id"), text: text(args, "text"), wire }),
		"about.get": () => aboutInfo(),
		"projects.list": () => ({ ok: true, projects: listProjects() }),
		"projects.save": (args) => ({
			ok: true,
			projects: saveProject({ worktree: args.worktree, name: args.name, color: args.color }),
		}),
		"skills.list": (args) => skillsCommand(args),
		"commands.search": (args) => searchCommands(text(args, "query")),
		...reviewCommands,
		// The one apply path: the same reconcile a settings save calls, then a fresh count.
		// No restart, no window, no second configuration loader.
		"config.reload": async () => {
			await mcp.reconcile(readMcpServers());
			return { ok: true, servers: readMcpServers().length };
		},
	};
}
