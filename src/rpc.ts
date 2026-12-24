/**
 * The page commands. Every name comes from `protocol.ts`, so the page and the backend
 * cannot drift; the loop, store and provider stay behind their own seams.
 */
import { app as defaultApp, type App } from "crust";
import { forgetSnapshot } from "./agent/git/snapshot.ts";
import { SessionBus } from "./agent/loop/events.ts";
import { AgentLoop } from "./agent/loop.ts";
import { listModels, streamChat } from "./agent/provider.ts";
import { PermissionGate } from "./agent/permission.ts";
import { bindQuestions, currentQuestions, QuestionHub } from "./agent/question.ts";
import { readMcpServers } from "./agent/mcp/config.ts";
import { McpHost } from "./agent/mcp/host.ts";
import { createToolRegistry } from "./agent/tools/index.ts";
import type { ToolExecutor } from "./agent/tools/types.ts";
import { COMMANDS, type Decision } from "./protocol.ts";
import { createDispatch } from "./rpc/dispatch.ts";
import { modeCycleCommand } from "./rpc/mode-cycle.ts";
import { defaultWire } from "./rpc/wire.ts";
import { settingsPatchOf } from "./rpc/settings-patch.ts";
import { uiState } from "./ui-state.ts";
import { diffCommand } from "./rpc/diff.ts";
import { seededModelList } from "./seed.ts";
import { extraCommands, type DelegatedCommands } from "./rpc/extra.ts";
import { promptCommand, queueCommand } from "./rpc/prompt.ts";
import { repairCommands } from "./rpc/repair-extra.ts";
import { sessionSearchCommand } from "./rpc/sessions-search.ts";
import { statsDailyCommand } from "./rpc/stats-daily.ts";
import { configureScheduler, scheduleCommand } from "./rpc/schedule.ts";
import { persistServers, settingsView, validateServers } from "./store/mcp-servers.ts";
import * as sessions from "./store/session.ts";
import * as settings from "./store/settings.ts";
import * as unread from "./store/unread.ts";

type Args = Record<string, unknown>;
type Handler = (args: Args) => unknown | Promise<unknown>;
export interface RpcDeps {
	app?: App;
	bus?: SessionBus;
	gate?: PermissionGate;
	loop?: AgentLoop;
	tools?: ToolExecutor;
	mcp?: McpHost;
	apiKey?: () => string;
	pick?: () => Promise<{ path: string | null }>;
}

/** The transport-independent handle. A second transport calls `dispatch`, never a second loop. */
export interface RpcHandle {
	dispatch: (name: string, args?: Args) => unknown | Promise<unknown>;
	bus: SessionBus;
	loop: AgentLoop;
	count: number;
}

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

function decisionOf(value: unknown): Decision {
	return value === "once" || value === "session" || value === "reject" ? value : "reject";
}

export function registerCommands(deps: RpcDeps = {}): RpcHandle {
	const app = deps.app ?? defaultApp;
	const bus = deps.bus ?? new SessionBus(sessions);
	bindQuestions(new QuestionHub(bus));
	const gate = deps.gate ?? new PermissionGate(bus);
	const tools = deps.tools ?? createToolRegistry();
	// MCP notes are transcript lines, not tool errors; a dead server is named once per session.
	const note = (line: string): void => {
		console.log(`  mcp    ${line}`);
		for (const meta of sessions.list()) bus.emit(meta.id, { type: "note", text: line });
	};
	const mcp = deps.mcp ?? new McpHost(tools, { note });
	const wire = defaultWire(deps.apiKey ?? (() => ""));
	const loop =
		deps.loop ??
		new AgentLoop({ bus, gate, tools: mcp, stream: streamChat, wire });
	void mcp.reconcile(readMcpServers());
	const handlers: Record<DelegatedCommands, Handler> = {
		"session.list": () => sessions.list(),
		"session.new": (args) => {
			const worktree = text(args, "worktree");
			if (!worktree) throw new Error("session.new needs a worktree");
			// A path is never a title: callers without a stated title get a human one.
			return sessions.create(worktree, text(args, "title") || "New session");
		},
		"session.rename": (args) => {
			sessions.rename(text(args, "id"), text(args, "title"));
			return true;
		},
		"session.delete": (args) => {
			const id = text(args, "id");
			forgetSnapshot(id);
			loop.forget(id);
			bus.clear(id);
			// The unread cursor is keyed by session id; leaving it behind would orphan a key.
			unread.forget(id);
			sessions.remove(id);
			return true;
		},
		prompt: (args) => promptCommand(args, { bus, loop }),
		queue: (args) => queueCommand(args, { bus, loop }),
		cancel: (args) => {
			loop.cancel(text(args, "id"));
			return true;
		},
		poll: (args) => {
			const id = text(args, "id");
			const raw = args.cursor;
			const cursor = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, raw) : 0;
			// A page that reloaded asks for the tail cursor first: poll with MAX_SAFE_INTEGER.
			if (cursor >= Number.MAX_SAFE_INTEGER - 1) return { cursor: bus.cursor(id), events: [] };
			return bus.since(id, Math.floor(cursor));
		},
		"permission.answer": (args) => {
			const request = args.request;
			if (typeof request !== "object" || request === null) return false;
			const value = request as { id?: unknown; tool?: unknown };
			const id = typeof value.id === "string" && value.id ? value.id : text(args, "id");
			if (typeof value.tool !== "string") return false;
			return loop.answer(id, { id, tool: value.tool }, decisionOf(args.decision));
		},
		"question.answer": (args) => {
			const answered = currentQuestions()?.answer(text(args, "id"), text(args, "answer"));
			if (!answered) throw new Error("question.answer needs a pending question");
			return true;
		},
		"settings.get": () => settingsView(),
		"ui.state": uiState,
		"mode.cycle": () => modeCycleCommand(),
		"settings.save": (args) => {
			const patch = settingsPatchOf(args);
			// Validate first: a bad entry must not disturb the stored server list.
			const servers = "mcpServers" in args ? validateServers(args.mcpServers) : readMcpServers();
			settings.save(patch);
			persistServers(servers);
			// One apply path: every save reloads the configured servers into the running host.
			void mcp.reconcile(readMcpServers());
			return settingsView();
		},
		// Retry is one reconcile of the configured set, never a settings write. The name check
		// runs first so a stale row cannot reconnect the host.
		"mcp.retry": async (args) => {
			const servers = readMcpServers();
			const name = text(args, "name");
			if (!servers.some((server) => server.name === name)) {
				throw new Error("mcp.retry needs a configured server");
			}
			await mcp.reconcile(servers);
			return { ok: true, servers: servers.length };
		},
		"model.list": async () => {
	const seeded = seededModelList();
	if (seeded) return seeded;
	return await listModels(wire());
},
		"worktree.pick": async () =>
			deps.pick ? await deps.pick() : { path: null },
		schedule: (args) => scheduleCommand(args),
		diff: diffCommand,
		"sessions.search": (args) => sessionSearchCommand(args),
		"stats.daily": () => statsDailyCommand(),
	};
	// Sessions and jobs handlers come from extra.ts; COMMANDS alone gates the page.
	const allHandlers = {
		...handlers,
		...extraCommands(loop, wire, mcp),
		...repairCommands({
			loop,
			compact: { open: sessions.open, note: (id, text) => bus.emit(id, { type: "note", text }) },
		}),
	};
	const dispatch = createDispatch(allHandlers);
	// The page goes through the same wrapper as the scheduler and the HTTP routes.
	for (const name of COMMANDS) app.command(name, (args) => dispatch(name, args));
	if (typeof app.on === "function") app.on("before-quit", () => mcp.close());
	// One scheduler per process, armed here so a due entry takes the same prompt path as
	// the page and the HTTP server. `note` logs: a deleted session has no bus to emit into.
	configureScheduler({
		dispatch: (session, text) => {
			void Promise.resolve(dispatch("prompt", { id: session, text })).catch((error) =>
				console.log(`  schedule ${session}: ${String(error)}`),
			);
		},
		sessionExists: (id) => sessions.list().some((meta) => meta.id === id),
		note: (session, text) => console.log(`  schedule ${session}: ${text}`),
		defaultSession: () => sessions.list()[0]?.id ?? "",
	});
	return { dispatch, bus, loop, count: COMMANDS.length };
}
