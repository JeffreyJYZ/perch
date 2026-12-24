// The MCP server list lives in settings.json beside the other settings. These helpers keep its
// validation and persistence out of rpc.ts, which is only the page-command registry.

import { readFileSync } from "node:fs";
import { effectiveAccent } from "../accent-effective.ts";
import { effectiveTheme } from "../theme-effective.ts";
import { readMcpServers, type McpServerConfig } from "../agent/mcp/config.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./paths.ts";
import * as settings from "./settings.ts";

/** What the settings pane reads: the stored settings plus the live MCP server list. */
export function settingsView(): Record<string, unknown> {
	const view = settings.read();
	return {
		...view,
		theme: effectiveTheme(view.theme),
		accent: effectiveAccent(view.accent),
		mcpServers: readMcpServers(),
	};
}

/** Re-add the server list after settings.save rewrote the file; it drops unknown fields. */
export function persistServers(servers: McpServerConfig[]): void {
	const path = settingsPath();
	let stored: Record<string, unknown> = {};
	if (fileExists(path)) {
		try {
			const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
			if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
				stored = parsed as Record<string, unknown>;
			}
		} catch {
			// A broken file is replaced by the server list just handed to us.
		}
	}
	stored.mcpServers = servers;
	writeJsonAtomic(path, stored);
}

/** Validate before any write so a bad entry leaves the stored server list untouched. */
export function validateServers(value: unknown): McpServerConfig[] {
	if (!Array.isArray(value)) throw new Error("MCP servers: expected a list.");
	const seen = new Set<string>();
	const out: McpServerConfig[] = [];
	for (const raw of value) {
		if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
			throw new Error("MCP server: invalid entry.");
		}
		const entry = raw as Record<string, unknown>;
		const name = typeof entry.name === "string" ? entry.name.trim() : "";
		if (!name) throw new Error('MCP server "name": enter a name.');
		if (seen.has(name)) throw new Error(`MCP server "name": duplicate name "${name}".`);
		seen.add(name);
		const kind =
			entry.transport === "http" ||
			(entry.transport !== "stdio" && typeof entry.url === "string" && entry.url)
				? "http"
				: "stdio";
		const config: McpServerConfig = { name, transport: kind };
		if (entry.enabled === false) config.enabled = false;
		if (kind === "stdio") {
			const command = typeof entry.command === "string" ? entry.command.trim() : "";
			if (!command) throw new Error('MCP server "command": a Local server needs a command.');
			config.command = command;
			if (Array.isArray(entry.args)) {
				config.args = entry.args.filter((arg): arg is string => typeof arg === "string");
			}
		} else {
			const url = typeof entry.url === "string" ? entry.url.trim() : "";
			if (!/^https?:\/\//i.test(url)) {
				throw new Error('MCP server "url": a Remote server needs an http(s) URL.');
			}
			config.url = url;
		}
		out.push(config);
	}
	return out;
}
