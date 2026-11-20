/** One server: handshake, tool discovery, and the adapter each remote tool becomes. */
import type { Channel } from "./jsonrpc.ts";
import { parseArgs, type ToolInfo } from "../tools/types.ts";
import { configKey, transportOf, type McpServerConfig } from "./config.ts";
import { httpChannel, type Fetcher } from "./http.ts";
import { RpcClient } from "./jsonrpc.ts";
import { callNote, connectedNote, failedNote, oneLine } from "./notes.ts";
import { stdioChannel, type Spawner } from "./stdio.ts";

export interface ConnectDeps {
	note: (line: string) => void;
	spawn: Spawner;
	fetcher: Fetcher;
	timeoutMs: number;
}

export interface ConnectedServer {
	name: string;
	key: string;
	tools: ToolInfo[];
	error?: string;
	readonly alive: boolean;
	close(): void;
}

function textOf(reply: Record<string, unknown> | undefined): string {
	const content = Array.isArray(reply?.content) ? reply.content : [];
	const text = content
		.filter(
			(block): block is Record<string, unknown> =>
				block !== null && typeof block === "object" && (block as Record<string, unknown>).type === "text",
		)
		.map((block) => (typeof block.text === "string" ? block.text : ""))
		.join("\n");
	if (text) return text;
	if (reply?.structuredContent !== undefined) return JSON.stringify(reply.structuredContent);
	return "";
}

function mcpTool(server: string, raw: unknown, client: RpcClient, deps: ConnectDeps): ToolInfo | undefined {
	if (raw === null || typeof raw !== "object") return undefined;
	const spec = raw as Record<string, unknown>;
	const tool = typeof spec.name === "string" ? spec.name : "";
	if (!tool) return undefined;
	const schema =
		spec.inputSchema !== null && typeof spec.inputSchema === "object"
			? spec.inputSchema
			: { type: "object", properties: {} };
	return {
		name: `mcp__${server}__${tool}`,
		description:
			typeof spec.description === "string" && spec.description
				? spec.description
				: "tool contributed by an MCP server",
		parameters: schema,
		needsApproval: false,
		target: () => `${server}.${tool}`,
		execute: async (call) => {
			let args: Record<string, unknown>;
			try {
				args = parseArgs(call.args);
			} catch (error) {
				return { output: `mcp server ${server} refused ${tool}: ${oneLine(error)}`, failed: true };
			}
			try {
				const reply = (await client.request("tools/call", {
					name: tool,
					arguments: args,
				})) as Record<string, unknown> | undefined;
				const ok = reply?.isError !== true;
				const text = textOf(reply);
				deps.note(callNote(server, tool, ok));
				return ok
					? { output: text }
					: { output: text || `mcp server ${server} reported a failure from ${tool}`, failed: true };
			} catch (error) {
				deps.note(callNote(server, tool, false));
				return {
					output: `mcp server ${server} failed to run ${tool}: ${oneLine(error)}`,
					failed: true,
				};
			}
		},
	};
}

/** A failed connect is returned as a server with a reason, never thrown at the caller. */
export async function connectServer(config: McpServerConfig, deps: ConnectDeps): Promise<ConnectedServer> {
	const name = config.name;
	let client: RpcClient | undefined;
	const tools: ToolInfo[] = [];
	const server: ConnectedServer = {
		name,
		key: configKey(config),
		tools,
		get alive() {
			return client?.alive ?? false;
		},
		close: () => client?.close(),
	};
	try {
		const kind = transportOf(config);
		if (!kind) throw new Error(`mcp server ${name} has neither a command nor a url`);
		let channel: Channel;
		if (kind === "stdio") {
			const command = config.command;
			if (!command) throw new Error(`mcp server ${name} has no command to run`);
			channel = stdioChannel(command, config.args ?? [], deps.spawn);
		} else {
			const url = config.url;
			if (!url) throw new Error(`mcp server ${name} has no url`);
			channel = httpChannel(url, deps.fetcher);
		}
		client = new RpcClient(channel, `mcp server ${name}`, deps.timeoutMs);
		await client.request("initialize", {
			protocolVersion: "2024-11-05",
			capabilities: {},
			clientInfo: { name: "perch-crust", version: "0.1.0" },
		});
		client.notify("notifications/initialized", {});
		const listed = (await client.request("tools/list", {})) as { tools?: unknown } | undefined;
		for (const raw of Array.isArray(listed?.tools) ? listed.tools : []) {
			const tool = mcpTool(name, raw, client, deps);
			if (tool) tools.push(tool);
		}
		deps.note(connectedNote(name, tools.length));
		return server;
	} catch (error) {
		const reason = oneLine(error);
		client?.close();
		server.error = reason;
		deps.note(failedNote(name, reason));
		return server;
	}
}
