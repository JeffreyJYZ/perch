/**
 * The page commands. Every name comes from `protocol.ts`, so the page and the backend
 * cannot drift; the loop, store and provider stay behind their own seams.
 */
import { basename } from "node:path";
import { app as defaultApp, type App } from "crust";
import { capture, forgetSnapshot } from "./agent/git/snapshot.ts";
import { restore } from "./agent/git/restore.ts";
import { diffPath, fileDiff, mergeDiffs } from "./agent/git/diff.ts";
import { writtenPaths } from "./agent/git/last-turn.ts";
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
import { persistServers, settingsView, validateServers } from "./store/mcp-servers.ts";
import * as sessions from "./store/session.ts";
import * as settings from "./store/settings.ts";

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

export function registerCommands(deps: RpcDeps = {}): void {
	const app = deps.app ?? defaultApp;
	const bus = deps.bus ?? new SessionBus(sessions);
	const gate = deps.gate ?? new PermissionGate(bus);
	const tools = deps.tools ?? createToolRegistry();
	// MCP notes are transcript lines, not tool errors. They land in every open session and in the
	// backend log, so a server that will not start is named once without failing anybody's turn.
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
	// compact and undo are supplied by allHandlers below, not by this literal.
	const handlers: Record<Exclude<(typeof COMMANDS)[number], "compact" | "undo">, Handler> = {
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
			sessions.remove(id);
			return true;
		},
		prompt: async (args) => {
			const id = text(args, "id");
			const prompt = text(args, "text");
			const { meta, items } = sessions.open(id);
			if (items.length === 0) sessions.rename(id, firstLine(prompt));
			// The snapshot is a git tree object captured before the turn can touch the worktree.
			const snap = await capture(meta.worktree, id);
			if (!snap.ok) bus.emit(id, { type: "note", text: snap.reason });
			loop.prompt({ session: id, text: prompt, worktree: meta.worktree, items });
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
		diff: async (args) => {
			const id = text(args, "id");
			if (!id) return { ok: false, reason: "diff needs a session id" };
			let opened: ReturnType<typeof sessions.open>;
			try {
				opened = sessions.open(id);
			} catch (error) {
				return { ok: false, reason: error instanceof Error ? error.message : String(error) };
			}
			const written = writtenPaths(opened.meta.worktree, opened.items);
			if (written.length === 0) {
				return { ok: false, reason: "the last finished turn wrote no files" };
			}
			const raw = text(args, "path");
			if (raw) {
				const path = diffPath(opened.meta.worktree, raw);
				if (!path.ok) return path;
				if (!written.includes(path.path)) {
					return { ok: false, reason: `path "${raw}" was not written in the last finished turn` };
				}
				return await fileDiff(opened.meta.worktree, raw);
			}
			const results = await Promise.all(
				written.map(async (path) => await fileDiff(opened.meta.worktree, path)),
			);
			return mergeDiffs(results);
		},
	};
	// Entries other lanes own the behaviour for. They stay dormant until their names land in
	// COMMANDS (image lane owns protocol.ts this wave); the strict type above still guards the core.
	const allHandlers = {
		...handlers,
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
}
