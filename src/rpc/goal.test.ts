// session.goal through the page command: exact refusals and meta persistence.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "../agent/mcp/host.ts";
import { registerCommands } from "../rpc.ts";
import { resetDataDir, sessionMetaPath, setDataDir } from "../store/paths.ts";
import { create } from "../store/session.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;
let data: string;
let id: string;
let commands: Map<string, Handler>;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpcgoal-"));
	setDataDir(data);
	id = create("/work", "goal chat").id;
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

const goal = (args: Record<string, unknown>): unknown | Promise<unknown> =>
	commands.get("session.goal")?.(args);
const onDisk = (): Record<string, unknown> =>
	JSON.parse(readFileSync(sessionMetaPath(id), "utf8")) as Record<string, unknown>;

test("registers session.goal as a page command", () => {
	expect(commands.has("session.goal")).toBe(true);
});

test("the two refusals are verbatim", () => {
	expect(() => goal({ op: "set", text: "x" })).toThrow("session.goal needs a session id");
	expect(() => goal({ id, op: "set", text: "   " })).toThrow("goal text is empty");
});

test("set, get and clear round through the command and the session meta file", async () => {
	expect(await goal({ id, op: "get" })).toEqual({ ok: true, goal: null, paused: false });
	expect(await goal({ id, op: "set", text: "  finish wave 28  " })).toEqual({
		ok: true,
		goal: "finish wave 28",
		paused: false,
	});
	expect(onDisk().goal).toEqual({ text: "finish wave 28", paused: false });
	expect(await goal({ id, op: "get" })).toEqual({ ok: true, goal: "finish wave 28", paused: false });
	expect(await goal({ id, op: "clear" })).toEqual({ ok: true, goal: null, paused: false });
	expect(onDisk()).not.toHaveProperty("goal");
});

test("pause and resume flip the flag; set clears it", async () => {
	expect(await goal({ id, op: "set", text: "hold" })).toEqual({
		ok: true,
		goal: "hold",
		paused: false,
	});
	expect(await goal({ id, op: "pause" })).toEqual({ ok: true, goal: "hold", paused: true });
	expect(await goal({ id, op: "get" })).toEqual({ ok: true, goal: "hold", paused: true });
	expect(onDisk().goal).toEqual({ text: "hold", paused: true });
	expect(await goal({ id, op: "resume" })).toEqual({ ok: true, goal: "hold", paused: false });
	expect(await goal({ id, op: "set", text: "again" })).toEqual({
		ok: true,
		goal: "again",
		paused: false,
	});
});

test("pause and resume with no goal refuse in one sentence", () => {
	expect(() => goal({ id, op: "pause" })).toThrow("no goal to pause");
	expect(() => goal({ id, op: "resume" })).toThrow("no goal to resume");
});

test("an old string goal gets back with paused false", () => {
	const stored = JSON.parse(readFileSync(sessionMetaPath(id), "utf8")) as Record<string, unknown>;
	stored.goal = "legacy";
	writeFileSync(sessionMetaPath(id), JSON.stringify(stored));
	expect(goal({ id, op: "get" })).toEqual({ ok: true, goal: "legacy", paused: false });
	expect(goal({ id, op: "pause" })).toEqual({ ok: true, goal: "legacy", paused: true });
});
