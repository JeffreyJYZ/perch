import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "../agent/mcp/host.ts";
import { registerCommands, type RpcHandle } from "../rpc.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";

const SERVERS = [
	{ name: "alpha", transport: "stdio", command: "npx alpha" },
	{ name: "remote", transport: "http", url: "https://example.test/mcp" },
];

let dir: string;
let calls: unknown[][];
let dispatch: RpcHandle["dispatch"];

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-mcp-retry-"));
	setDataDir(dir);
	writeFileSync(join(dir, "settings.json"), `${JSON.stringify({ mcpServers: SERVERS })}\n`);
	calls = [];
	const app = {
		command() {},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const mcp = {
		async reconcile(configs: unknown[]) {
			calls.push(configs);
		},
		close() {},
	} as unknown as McpHost;
	dispatch = registerCommands({ app, mcp }).dispatch;
	// Registration reconciles once at startup; count only what retry itself does.
	calls.length = 0;
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("mcp.retry reconciles once and answers the configured server count", async () => {
	const answer = (await dispatch("mcp.retry", { name: "alpha" })) as {
		ok: boolean;
		servers: number;
	};
	expect(calls).toHaveLength(1);
	expect(answer).toEqual({ ok: true, servers: 2 });
	expect((calls[0] as { name: string }[]).map((server) => server.name)).toEqual([
		"alpha",
		"remote",
	]);
});

test("an unknown name refuses verbatim before reconcile is called", async () => {
	await expect(dispatch("mcp.retry", { name: "ghost" })).rejects.toThrow(
		"mcp.retry needs a configured server",
	);
	expect(calls).toHaveLength(0);
});

test("an absent name refuses verbatim before reconcile is called", async () => {
	await expect(dispatch("mcp.retry", {})).rejects.toThrow("mcp.retry needs a configured server");
	expect(calls).toHaveLength(0);
});
