/**
 * One host owns every configured server. `reconcile` connects, keeps or drops only what changed,
 * and this host is itself a ToolExecutor — the loop sees remote tools beside the built-ins.
 */
import type { ToolCall, ToolContext, ToolExecutor, ToolInfo, ToolResult } from "../tools/types.ts";
import { configKey, transportOf, type McpServerConfig } from "./config.ts";
import { connectServer, type ConnectedServer } from "./connect.ts";
import type { Fetcher } from "./http.ts";
import { removedNote } from "./notes.ts";
import { spawnStdio, type Spawner } from "./stdio.ts";

export interface HostDeps {
	note?: (line: string) => void;
	spawn?: Spawner;
	fetcher?: Fetcher;
	timeoutMs?: number;
}

const defaults: Required<Omit<HostDeps, "note">> = {
	spawn: spawnStdio,
	fetcher: (url, init) => fetch(url, init),
	timeoutMs: 30000,
};

export class McpHost implements ToolExecutor {
	readonly #servers: ConnectedServer[] = [];
	readonly #tools = new Map<string, ToolInfo>();
	readonly #notes: string[] = [];
	readonly #deps: HostDeps;

	constructor(
		private readonly base: ToolExecutor,
		deps: HostDeps = {},
	) {
		this.#deps = deps;
	}

	#note(line: string): void {
		this.#notes.push(line);
		this.#deps.note?.(line);
	}

	/** Every line written so far, oldest first; tests and the pane read this without a bus. */
	notes(): string[] {
		return [...this.#notes];
	}

	serverNames(): string[] {
		return this.#servers.filter((server) => server.alive).map((server) => server.name);
	}

	failed(): [string, string][] {
		return this.#servers.flatMap((server) => (server.error ? [[server.name, server.error]] : []));
	}

	/** Match the configured set. Same name and target keeps its connection and its tools. */
	async reconcile(configs: McpServerConfig[]): Promise<void> {
		const wanted = new Map<string, McpServerConfig>();
		for (const config of configs) {
			if (!config.name || config.enabled === false || !transportOf(config)) continue;
			if (!wanted.has(config.name)) wanted.set(config.name, config);
		}
		const kept: ConnectedServer[] = [];
		for (const server of this.#servers) {
			const config = wanted.get(server.name);
			const unchanged = config !== undefined && server.key === configKey(config);
			// A failed entry is remembered, not retried on every save. A dead child is replaced.
			if (!unchanged || (!server.alive && server.error === undefined)) {
				server.close();
				this.#note(removedNote(server.name, server.tools.length));
				continue;
			}
			kept.push(server);
		}
		this.#servers.length = 0;
		this.#servers.push(...kept);
		for (const [name, config] of wanted) {
			if (this.#servers.some((server) => server.name === name)) continue;
			const server = await connectServer(config, {
				spawn: this.#deps.spawn ?? defaults.spawn,
				fetcher: this.#deps.fetcher ?? defaults.fetcher,
				timeoutMs: this.#deps.timeoutMs ?? defaults.timeoutMs,
				note: (line) => this.#note(line),
			});
			this.#servers.push(server);
		}
		this.#rebuild();
	}

	#rebuild(): void {
		this.#tools.clear();
		for (const server of this.#servers) {
			if (!server.alive) continue;
			for (const tool of server.tools) this.#tools.set(tool.name, tool);
		}
	}

	specs(): unknown[] {
		return [
			...this.base.specs(),
			...[...this.#tools.values()].map((tool) => ({
				type: "function",
				function: {
					name: tool.name,
					description: tool.description,
					parameters: tool.parameters ?? { type: "object", properties: {} },
				},
			})),
		];
	}

	describe(name: string): ToolInfo | undefined {
		return this.base.describe(name) ?? this.#tools.get(name);
	}

	async call(call: ToolCall, ctx: ToolContext): Promise<ToolResult> {
		const tool = this.#tools.get(call.name);
		if (tool?.execute) return await tool.execute(call, ctx);
		return await this.base.call(call, ctx);
	}

	/** Quit, or a dropped child: kill every process this host still owns. */
	close(): void {
		for (const server of this.#servers) server.close();
	}
}
