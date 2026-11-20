/** MCP server entries as the settings pane will write them, read from settings.json. */
import { readFileSync } from "node:fs";
import { fileExists, settingsPath } from "../../store/paths.ts";

export interface McpServerConfig {
	name: string;
	/** A pane can turn a server off without forgetting it. Absent means on. */
	enabled?: boolean;
	transport?: "stdio" | "http";
	command?: string;
	args?: string[];
	url?: string;
}

export type TransportKind = "stdio" | "http";

/** An explicit transport wins; otherwise the shape says which one it is. */
export function transportOf(config: McpServerConfig): TransportKind | undefined {
	if (config.transport === "stdio" || config.transport === "http") return config.transport;
	if (typeof config.url === "string" && config.url) return "http";
	if (typeof config.command === "string" && config.command) return "stdio";
	return undefined;
}

/** Identity of a connection. A changed key means drop the old child and connect the new one. */
export function configKey(config: McpServerConfig): string {
	const kind = transportOf(config);
	const target =
		kind === "http" ? config.url : kind === "stdio" ? [config.command, ...(config.args ?? [])] : null;
	return JSON.stringify([config.name, kind, target]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseConfig(value: unknown): McpServerConfig | undefined {
	if (!isRecord(value) || typeof value.name !== "string" || !value.name) return undefined;
	const config: McpServerConfig = { name: value.name };
	if (value.enabled === false) config.enabled = false;
	if (value.transport === "stdio" || value.transport === "http") config.transport = value.transport;
	if (typeof value.command === "string" && value.command) config.command = value.command;
	if (typeof value.url === "string" && value.url) config.url = value.url;
	if (Array.isArray(value.args)) config.args = value.args.filter((arg): arg is string => typeof arg === "string");
	return transportOf(config) ? config : undefined;
}

/** Missing or broken settings yield no servers, never a failed turn. */
export function readMcpServers(): McpServerConfig[] {
	const path = settingsPath();
	if (!fileExists(path)) return [];
	try {
		const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
		if (!isRecord(parsed) || !Array.isArray(parsed.mcpServers)) return [];
		const configs: McpServerConfig[] = [];
		for (const raw of parsed.mcpServers) {
			const config = parseConfig(raw);
			if (config) configs.push(config);
		}
		return configs;
	} catch {
		return [];
	}
}
