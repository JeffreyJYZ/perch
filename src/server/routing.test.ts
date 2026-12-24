// The HTTP route reaches the same loop a typed prompt does: the server calls rpc.dispatch,
// and that handler calls loop.prompt. The fake loop is the seam we watch.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { AgentLoop, PromptArgs } from "../agent/loop.ts";
import type { McpHost } from "../agent/mcp/host.ts";
import type { ToolExecutor } from "../agent/tools/types.ts";
import { registerCommands } from "../rpc.ts";
import { resetDataDir, setDataDir, settingsPath } from "../store/paths.ts";
import * as sessions from "../store/session.ts";
import { startServer, type ServerHandle } from "./api.ts";
import { serverEnabled } from "./config.ts";

let data: string;
let worktree: string;
let id: string;
let prompted: PromptArgs[];
let handle: ServerHandle | undefined;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-srvroute-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-srvwt-"));
	setDataDir(data);
	prompted = [];
	const app = {
		command() {},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const loop = {
		prompt: (args: PromptArgs) => prompted.push(args),
		cancel() {},
		forget() {},
		running: () => false,
		answer: () => true,
	} as unknown as AgentLoop;
	const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
	const rpc = registerCommands({ app, loop, mcp, tools: {} as ToolExecutor });
	id = sessions.create(worktree, "http prompt").id;
	handle = startServer({
		dispatch: rpc.dispatch,
		list: () => sessions.list(),
		token: "route-token",
	});
});

afterEach(() => {
	handle?.stop();
	handle = undefined;
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
	rmSync(worktree, { recursive: true, force: true });
	delete process.env.PERCH_SERVER;
});

test("POST /sessions/:id/prompt runs the same loop a typed prompt uses", async () => {
	const res = await fetch(`http://127.0.0.1:${handle?.port}/sessions/${id}/prompt`, {
		method: "POST",
		headers: { authorization: "Bearer route-token", "content-type": "application/json" },
		body: JSON.stringify({ text: "do the thing" }),
	});
	expect(res.status).toBe(200);
	expect(prompted).toHaveLength(1);
	expect(prompted[0]?.text).toBe("do the thing");
	expect(prompted[0]?.session).toBe(id);
});

test("server is off by default and on when settings.json says server: true", () => {
	expect(serverEnabled()).toBe(false);
	writeFileSync(settingsPath(), `${JSON.stringify({ theme: "dark" })}\n`);
	expect(serverEnabled()).toBe(false);
	writeFileSync(settingsPath(), `${JSON.stringify({ server: true })}\n`);
	expect(serverEnabled()).toBe(true);
});

test("PERCH_SERVER=1 enables without a settings file", () => {
	process.env.PERCH_SERVER = "1";
	expect(serverEnabled()).toBe(true);
});
