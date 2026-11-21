// The two shipped agents cycle through one protocol command. Each flip is written by
// settings.save, the composer's own path, and a running turn is left alone entirely.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { AgentLoop } from "./agent/loop.ts";
import type { SessionBus } from "./agent/loop/events.ts";
import type { McpHost } from "./agent/mcp/host.ts";
import { COMMANDS } from "./protocol.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir, settingsPath } from "./store/paths.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

let data: string;
let commands: Map<string, Handler>;

function setup(loop?: AgentLoop, bus?: SessionBus): void {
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
	registerCommands({ app, mcp, loop, bus });
}

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-cycle-"));
	setDataDir(data);
	setup();
});
afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

const cycle = async () => (await commands.get("mode.cycle")?.({})) as Record<string, unknown>;
const get = async () => (await commands.get("settings.get")?.({})) as Record<string, unknown>;
const disk = () => JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;

test("mode.cycle is a protocol name with a registered handler", () => {
	expect(COMMANDS).toContain("mode.cycle");
	expect(commands.has("mode.cycle")).toBe(true);
});

test("mode.cycle flips build to plan and back, persisting each time", async () => {
	const first = await cycle();
	expect(first.mode).toBe("plan");
	expect(disk().mode).toBe("plan");
	expect((await get()).mode).toBe("plan");
	const second = await cycle();
	expect(second.mode).toBe("build");
	expect("mode" in disk()).toBe(false);
	expect((await get()).mode).toBe("build");
});

test("a cycle during a running turn never cancels it", async () => {
	let cancelled = 0;
	const events: { type: string; text?: string }[] = [];
	const loop = {
		running: () => true,
		queueItems: () => [],
		cancel: () => { cancelled += 1; },
	} as unknown as AgentLoop;
	const bus = {
		emit(_session: string, event: { type: string; text?: string }) { events.push(event); },
	} as unknown as SessionBus;
	setup(loop, bus);
	expect((await cycle()).mode).toBe("plan");
	expect(cancelled).toBe(0);
	expect(loop.running("s")).toBe(true);
	expect(events.filter((event) => event.text === "turn cancelled")).toEqual([]);
});
