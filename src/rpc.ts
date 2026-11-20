/**
 * The page commands. Every name comes from `protocol.ts`, so the page and the backend
 * cannot drift; the loop, store and provider stay behind their own seams.
 */
import { basename } from "node:path";
import { app as defaultApp, type App } from "crust";
import { capture, forgetSnapshot } from "./agent/git/snapshot.ts";
import { restore } from "./agent/git/restore.ts";
import { compactSession } from "./agent/loop/compact.ts";
import { SessionBus } from "./agent/loop/events.ts";
import { AgentLoop } from "./agent/loop.ts";
import { listModels, streamChat, type Wire } from "./agent/provider.ts";
import { PermissionGate } from "./agent/permission.ts";
import { readMcpServers } from "./agent/mcp/config.ts";
import { McpHost } from "./agent/mcp/host.ts";
import { createToolRegistry } from "./agent/tools/index.ts";
import type { ToolExecutor } from "./agent/tools/types.ts";
import { COMMANDS, type Decision } from "./protocol.ts";
import { attachmentsFrom } from "./rpc/attachments.ts";
import { diffCommand } from "./rpc/diff.ts";
import { extraCommands, type DelegatedCommands } from "./rpc/extra.ts";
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
}

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

function firstLine(value: string): string {
	return value.split(/\r?\n/, 1)[0]?.trim().slice(0, 120) || "(untitled)";
}

function decisionOf(value: unknown): Decision {
	return value === "once" || value === "session" || value === "reject" ? value : "reject";
}

function defaultWire(apiKey: () => string): () => Wire {
	return () => {
		const current = settings.read();
		if (!current.baseUrl) throw new Error("provider base URL is not set");
		const key = apiKey();
		if (!key) throw new Error("provider key is not set");
		return { baseUrl: current.baseUrl, apiKey: key, model: current.model };
	};
}

export function registerCommands(deps: RpcDeps = {}): RpcHandle {
	const app = deps.app ?? defaultApp;
	const bus = deps.bus ?? new SessionBus(sessions);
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
			return sessions.create(worktree, basename(worktree));
		},
		"session.open": (args) => sessions.open(text(args, "id")),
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
		prompt: async (args) => {
			const id = text(args, "id");
			const prompt = text(args, "text");
			const attachments = attachmentsFrom(args.attachments);
			const { meta, items } = sessions.open(id);
			if (items.length === 0) sessions.rename(id, firstLine(prompt));
			// The snapshot is a git tree object captured before the turn can touch the worktree.
			const snap = await capture(meta.worktree, id);
			if (!snap.ok) bus.emit(id, { type: "note", text: snap.reason });
			loop.prompt({ session: id, text: prompt, worktree: meta.worktree, items, attachments });
			return true;
		},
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
		"settings.get": () => settingsView(),
		"settings.save": (args) => {
			const patch: Parameters<typeof settings.save>[0] = {};
			for (const key of ["baseUrl", "model"] as const) {
				const value = text(args, key);
				if (value) patch[key] = value;
			}
			const theme = args.theme;
			if (theme === "dark" || theme === "light") patch.theme = theme;
			// Present means apply ("" clears through the store); absent means leave it alone.
			if (typeof args.fontSize !== "undefined") patch.fontSize = args.fontSize;
			// A chord table is an object, so presence — not truthiness — is the signal.
			if ("keybinds" in args) patch.keybinds = args.keybinds;
			const key = text(args, "apiKey");
			if (key) patch.apiKey = key;
			// Validate first: a bad entry must not disturb the stored server list.
			const servers = "mcpServers" in args ? validateServers(args.mcpServers) : readMcpServers();
			settings.save(patch);
			persistServers(servers);
			// One apply path: every save reloads the configured servers into the running host.
			void mcp.reconcile(readMcpServers());
			return settingsView();
		},
		"model.list": async () => await listModels(wire()),
		"worktree.pick": async () =>
			deps.pick ? await deps.pick() : { path: null },
		diff: diffCommand,
	};
	// Sessions and jobs handlers come from extra.ts; COMMANDS alone gates the page.
	const allHandlers = {
		...handlers,
		...extraCommands(loop),
		compact: (args: Args) =>
			compactSession(text(args, "id"), {
				open: sessions.open,
				note: (id, text) => bus.emit(id, { type: "note", text }),
			}),
		undo: async (args: Args) => {
			const id = text(args, "id");
			if (!id) return { ok: false, reason: "undo needs a session id" };
			return await restore(id, loop.running(id));
		},
	};
	for (const name of COMMANDS) app.command(name, allHandlers[name]);
	if (typeof app.on === "function") app.on("before-quit", () => mcp.close());
	const dispatch = (name: string, args: Args = {}): unknown | Promise<unknown> => {
		const handler = allHandlers[name as keyof typeof allHandlers];
		if (!handler) throw new Error(`unknown command ${name}`);
		return handler(args);
	};
	return { dispatch, bus, loop };
}
