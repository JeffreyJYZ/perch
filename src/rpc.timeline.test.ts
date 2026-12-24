// The page's settings.save is the only write path; prove both layout fields cross it.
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
	dir = mkdtempSync(join(tmpdir(), "perch-timeline-rpc-"));
	setDataDir(dir);
	commands = new Map();
	const app = {
		command(name: string, handler: Handler) { commands.set(name, handler); },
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

test("settings.save forwards width and density and settings.get re-reads them", async () => {
	await save({ timelineWidth: "wide", density: "compact" });
	expect((await current()).timelineWidth).toBe("wide");
	expect((await current()).density).toBe("compact");
	await save({ theme: "light" });
	expect((await current()).timelineWidth).toBe("wide");
	expect((await current()).density).toBe("compact");
});

test("absent settings are still Standard/Comfortable after a fresh save", async () => {
	await save({ theme: "light" });
	expect((await current()).timelineWidth).toBe("standard");
	expect((await current()).density).toBe("comfortable");
});
