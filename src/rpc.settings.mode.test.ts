// Mode persistence crosses the page's own path: settings.save args, then settings.json,
// then a fresh settings.get. Build is the default and leaves no stored key.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir, settingsPath } from "./store/paths.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

let data: string;
let commands: Map<string, Handler>;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpc-mode-"));
	setDataDir(data);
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
	rmSync(data, { recursive: true, force: true });
});

const save = async (args: Record<string, unknown>) =>
	(await commands.get("settings.save")?.(args)) as Record<string, unknown>;
const get = async () => (await commands.get("settings.get")?.({})) as Record<string, unknown>;
const disk = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;

test("plan survives settings.save and a fresh settings.get", async () => {
	const view = await save({ mode: "plan" });
	expect(view.mode).toBe("plan");
	expect(disk().mode).toBe("plan");
	// A fresh handler set reads the file again: the mode is on disk, not in memory.
	expect((await get()).mode).toBe("plan");
});

test("another save carries plan forward instead of clearing it", async () => {
	await save({ mode: "plan" });
	const view = await save({ model: "acme/model" });
	expect(view.mode).toBe("plan");
	expect(disk().mode).toBe("plan");
});

test("build is the default and removes the key", async () => {
	await save({ mode: "plan" });
	const view = await save({ mode: "build" });
	expect(view.mode).toBe("build");
	expect("mode" in disk()).toBe(false);
});

test("a legacy file with no mode reads as build", async () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark" }));
	expect((await get()).mode).toBe("build");
});

test("a hand-edited bad mode falls back to build and is not stored", async () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark", mode: "yolo" }));
	expect((await get()).mode).toBe("build");
	const view = await save({ model: "m2" });
	expect(view.mode).toBe("build");
	expect(disk().mode).toBeUndefined();
});
