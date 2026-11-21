// The RPC allowlist is the page's only write path. These prove the two new fields
// cross it unchanged and that settings.get returns the legacy-safe shape.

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
	data = mkdtempSync(join(tmpdir(), "perch-rpc-prefs-"));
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

test("settings.save passes enabledModels and locale through to the store", async () => {
	const view = await save({
		baseUrl: "https://x.test/v1",
		model: "a/model",
		enabledModels: ["a/model"],
		locale: "ar",
	});
	expect(view.enabledModels).toEqual(["a/model"]);
	expect(view.locale).toBe("ar");
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect(stored.enabledModels).toEqual(["a/model"]);
	expect(stored.locale).toBe("ar");
});

test("a legacy file returned by settings.get shows every model and auto language", async () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark" }));
	const view = (await commands.get("settings.get")?.({})) as Record<string, unknown>;
	expect(view.enabledModels).toBeNull(); // null means every model is enabled
	expect(view.locale).toBe("auto");
	await save({ model: "m" });
	expect("enabledModels" in JSON.parse(readFileSync(settingsPath(), "utf8"))).toBe(false);
});
