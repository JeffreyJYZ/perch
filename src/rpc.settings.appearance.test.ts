// The page's settings.save is the only write path. These prove the rail order and
// the motion flag cross it unchanged and that settings.get returns them to the pane.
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
	data = mkdtempSync(join(tmpdir(), "perch-rpc-appearance-"));
	setDataDir(data);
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
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark" }));
});
afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

const save = async (args: Record<string, unknown>) =>
	(await commands.get("settings.save")?.(args)) as Record<string, unknown>;
const get = async () => (await commands.get("settings.get")?.({})) as Record<string, unknown>;
const stored = (): Record<string, unknown> => JSON.parse(readFileSync(settingsPath(), "utf8"));

const ORDER = ["sources", "sessions", "files"];

test("settings.save forwards railTabs and reduceMotion and a second read returns both", async () => {
	const view = await save({ railTabs: ORDER, reduceMotion: true });
	expect(view.railTabs).toEqual(ORDER);
	expect(view.reduceMotion).toBe(true);

	const readBack = await get();
	expect(readBack.railTabs).toEqual(ORDER);
	expect(readBack.reduceMotion).toBe(true);

	expect(stored().railTabs).toEqual(ORDER);
	expect(stored().reduceMotion).toBe(true);
});

test("an unrelated save leaves both stored values alone", async () => {
	await save({ railTabs: ORDER, reduceMotion: true });
	const view = await save({ model: "m2" });
	expect(view.railTabs).toEqual(ORDER);
	expect(view.reduceMotion).toBe(true);
	expect(stored().railTabs).toEqual(ORDER);
	expect(stored().reduceMotion).toBe(true);
});

test("a default save writes neither key but still renders the defaults", async () => {
	const view = await save({ railTabs: ["sessions", "files", "sources"], reduceMotion: false });
	expect(view.railTabs).toEqual(["sessions", "files", "sources"]);
	expect(view.reduceMotion).toBe(false);
	expect("railTabs" in stored()).toBe(false);
	expect("reduceMotion" in stored()).toBe(false);
});

test("settings.save forwards accent and settings.get returns it after a reload", async () => {
	const view = await save({ accent: "indigo" });
	expect(view.accent).toBe("indigo");
	expect((await get()).accent).toBe("indigo");
	expect(stored().accent).toBe("indigo");
});

test("system and unknown accents clear the stored key", async () => {
	await save({ accent: "violet" });
	expect((await save({ accent: "system" })).accent).toBe("system");
	expect("accent" in stored()).toBe(false);
	await save({ accent: "green" });
	expect((await save({ accent: "blue" })).accent).toBe("system");
	expect((await get()).accent).toBe("system");
});

test("an unrelated save carries the stored accent forward", async () => {
	await save({ accent: "amber" });
	expect((await save({ model: "m2" })).accent).toBe("amber");
	expect(stored().accent).toBe("amber");
});
