// todo.list through the page command: one list, the map the tool writes.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "../agent/mcp/host.ts";
import {
	clearTodos,
	createTodoTool,
	todoList,
	todoRevision,
	type TodoItem,
} from "../agent/tools/todo.ts";
import { registerCommands } from "../rpc.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { create } from "../store/session.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;
let data: string;
let first: string;
let second: string;
let commands: Map<string, Handler>;

const ctx = (worktree: string) => ({ signal: new AbortController().signal, worktree });
const call = (args: unknown) => ({ id: "1", name: "todo", args: JSON.stringify(args) });
const item = (text: string, status: TodoItem["status"] = "pending"): TodoItem => ({ text, status });

function write(worktree: string, items: TodoItem[]): void {
	createTodoTool().execute!(call({ items }), ctx(worktree));
}

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpctodo-"));
	setDataDir(data);
	clearTodos();
	first = create("/work/a", "first").id;
	second = create("/work/b", "second").id;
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

const list = (args: Record<string, unknown>): unknown | Promise<unknown> => commands.get("todo.list")?.(args);

test("registers todo.list as a page command", () => {
	expect(commands.has("todo.list")).toBe(true);
});

test("the missing session id refusal is verbatim", () => {
	expect(() => list({})).toThrow("todo.list needs a session id");
});

test("todo.list reads the same map the tool writes, and a read never writes", async () => {
	const items = [item("one"), item("two", "completed")];
	write("/work/a", items);
	const before = todoRevision();
	expect(await list({ id: first })).toEqual({ ok: true, items });
	expect(todoRevision()).toBe(before);
	expect(todoList("/work/a")).toEqual(items);
});

test("two of five completed come back from the map, not a copy", async () => {
	const items = [
		item("one", "completed"),
		item("two", "completed"),
		item("three", "in_progress"),
		item("four"),
		item("five"),
	];
	write("/work/a", items);
	const answer = (await list({ id: first })) as { ok: boolean; items: TodoItem[] };
	expect(answer.ok).toBe(true);
	expect(answer.items).toHaveLength(5);
	expect(answer.items.filter((entry) => entry.status === "completed")).toHaveLength(2);
});

test("a session switch reloads that session's worktree list", async () => {
	write("/work/a", [item("alpha")]);
	write("/work/b", [item("beta", "in_progress")]);
	expect(await list({ id: first })).toEqual({ ok: true, items: [item("alpha")] });
	expect(await list({ id: second })).toEqual({ ok: true, items: [item("beta", "in_progress")] });
});

test("an unknown session is refused and does not invent a list", () => {
	expect(() => list({ id: "missing" })).toThrow("todo.list needs a known session: missing");
});
