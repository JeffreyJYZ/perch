/**
 * The page commands. Every name comes from `protocol.ts`, so the page and the backend
 * cannot drift; the loop, store and provider stay behind their own seams.
 */
import { basename } from "node:path";
import { app as defaultApp, type App } from "crust";
import { AgentLoop } from "./agent/loop.ts";
import { diffPath, fileDiff, mergeDiffs } from "./agent/git/diff.ts";
import { writtenPaths } from "./agent/git/last-turn.ts";
import { SessionBus } from "./agent/loop/events.ts";
import { listModels, streamChat, type Wire } from "./agent/provider.ts";
import { PermissionGate } from "./agent/permission.ts";
import { readMcpServers } from "./agent/mcp/config.ts";
import { McpHost } from "./agent/mcp/host.ts";
import { createToolRegistry } from "./agent/tools/index.ts";
import type { ToolExecutor } from "./agent/tools/types.ts";
import { COMMANDS, type Decision } from "./protocol.ts";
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
	const handlers: Record<(typeof COMMANDS)[number], Handler> = {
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
			loop.forget(text(args, "id"));
			bus.clear(text(args, "id"));
			sessions.remove(text(args, "id"));
			return true;
		},
		prompt: (args) => {
			const id = text(args, "id");
			const prompt = text(args, "text");
			const { meta, items } = sessions.open(id);
			if (items.length === 0) sessions.rename(id, firstLine(prompt));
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
		"settings.get": () => settings.read(),
		"settings.save": (args) => {
			const patch: Parameters<typeof settings.save>[0] = {};
			for (const key of ["baseUrl", "model"] as const) {
				const value = text(args, key);
				if (value) patch[key] = value;
			}
			const theme = args.theme;
			if (theme === "dark" || theme === "light") patch.theme = theme;
			const key = text(args, "apiKey");
			if (key) patch.apiKey = key;
			const saved = settings.save(patch);
			// The pane is written later; this wave reloads the configured servers on every save.
			void mcp.reconcile(readMcpServers());
			return saved;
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
	for (const name of COMMANDS) app.command(name, handlers[name]);
	if (typeof app.on === "function") app.on("before-quit", () => mcp.close());
}
