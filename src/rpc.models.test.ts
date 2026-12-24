// The picker reaches the store through settings.save; prove both model lists
// are forwarded and reappear on settings.get, and that a model-only save is clean.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;
let dir: string;
let commands: Map<string, Handler>;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-models-rpc-"));
	setDataDir(dir);
	commands = new Map();
	const app = {
		command(name: string, handler: Handler) {
			commands.set(name, handler);
		},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
	registerCommands({ app, mcp });
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const save = (args: Record<string, unknown>): Record<string, unknown> =>
	commands.get("settings.save")?.(args) as Record<string, unknown>;
const current = async (): Promise<Record<string, unknown>> =>
	(await commands.get("settings.get")?.({})) as Record<string, unknown>;

test("settings.save forwards recentModels and favoriteModels through to settings.get", async () => {
	await save({ model: "z-ai/glm", recentModels: ["z-ai/glm", "openai/gpt", "a/b", "c/d"] });
	await save({ favoriteModels: ["openai/gpt"] });
	const view = await current();
	expect(view.recentModels).toEqual(["z-ai/glm", "openai/gpt", "a/b"]);
	expect(view.favoriteModels).toEqual(["openai/gpt"]);
	await save({ theme: "light" });
	expect((await current()).favoriteModels).toEqual(["openai/gpt"]);
});
