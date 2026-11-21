// The RPC allowlist is the page's only write path. These prove the three new fields
// cross it unchanged, reach the file, and come back on the next settings.get.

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
	data = mkdtempSync(join(tmpdir(), "perch-rpc-type-"));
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
const file = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;

test("a page save with all three fields returns them on the next read", async () => {
	const view = await save({ fontFamily: "system", spellcheck: true, tabStrip: "compact" });
	expect(view.fontFamily).toBe("system");
	expect(view.spellcheck).toBe(true);
	expect(view.tabStrip).toBe("compact");
	const again = await get();
	expect(again.fontFamily).toBe("system");
	expect(again.spellcheck).toBe(true);
	expect(again.tabStrip).toBe("compact");
	expect(file().fontFamily).toBe("system");
	expect(file().spellcheck).toBe(true);
	expect(file().tabStrip).toBe("compact");
});

test("saving the three defaults through the page writes no keys", async () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://x.test/v1", model: "m", theme: "dark" }));
	const view = await save({ fontFamily: "mono", spellcheck: false, tabStrip: "strip" });
	expect(view.fontFamily).toBe("mono");
	expect(view.spellcheck).toBe(false);
	expect("tabStrip" in view).toBe(false); // strip is absent by design
	const stored = file();
	expect("fontFamily" in stored).toBe(false);
	expect("spellcheck" in stored).toBe(false);
	expect("tabStrip" in stored).toBe(false);
});

test("a non-default save survives an unrelated page save and clears back through the page", async () => {
	await save({ fontFamily: "system", spellcheck: true, tabStrip: "hidden" });
	await save({ theme: "light" });
	expect((await get()).fontFamily).toBe("system");
	expect((await get()).spellcheck).toBe(true);
	expect((await get()).tabStrip).toBe("hidden");
	// A save with other fields carries the tab mode forward; only the tabs pane clears it.
	await save({ fontFamily: "mono", spellcheck: false });
	const stored = file();
	expect("fontFamily" in stored).toBe(false);
	expect("spellcheck" in stored).toBe(false);
	expect(stored.tabStrip).toBe("hidden");
});

test("unknown page values fall back to the defaults in the view", async () => {
	const view = await save({ fontFamily: "serif", spellcheck: "true", tabStrip: "wide" });
	expect(view.fontFamily).toBe("mono");
	expect(view.spellcheck).toBe(false);
	expect("tabStrip" in view).toBe(false);
});
