// The page's settings.save is the only write path. These prove both sound flags
// cross it unchanged and that settings.get returns them to the pane.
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
	data = mkdtempSync(join(tmpdir(), "perch-rpc-sound-"));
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
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark" }));
});
afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

const save = async (args: Record<string, unknown>) =>
	(await commands.get("settings.save")?.(args)) as Record<string, unknown>;
const get = async () => (await commands.get("settings.get")?.({})) as Record<string, unknown>;

test("settings.save passes both sound flags through to the store and settings.get returns them", async () => {
	const view = await save({ soundOnDone: true, soundOnFail: false });
	expect(view.soundOnDone).toBe(true);
	expect(view.soundOnFail).toBe(false);
	const readBack = await get();
	expect(readBack.soundOnDone).toBe(true);
	expect(readBack.soundOnFail).toBe(false);
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect(stored.soundOnDone).toBe(true);
	expect(stored.soundOnFail).toBe(false);
});

test("an unrelated save leaves both stored flags alone", async () => {
	await save({ soundOnDone: true, soundOnFail: false });
	const view = await save({ model: "m2" });
	expect(view.soundOnDone).toBe(true);
	expect(view.soundOnFail).toBe(false);
});

test("legacy settings get shows the backward-compatible defaults", async () => {
	const view = await get();
	expect(view.soundOnDone).toBe(false);
	expect(view.soundOnFail).toBe(true);
});
