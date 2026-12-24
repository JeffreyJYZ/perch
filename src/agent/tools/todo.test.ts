import { beforeEach, expect, test } from "bun:test";
import { ToolRegistry } from "./registry.ts";
import {
	clearTodos,
	createTodoTool,
	MAX_ITEMS,
	MAX_TEXT,
	register,
	TODO_NAME,
	todoList,
	todoParameters,
	type TodoItem,
	type TodoStatus,
} from "./todo.ts";

const ctx = (worktree = "/tmp/wt-a") => ({ signal: new AbortController().signal, worktree });
const call = (args: unknown) => ({ id: "1", name: TODO_NAME, args: JSON.stringify(args) });
const item = (text: string, status: TodoStatus = "pending"): TodoItem => ({ text, status });

beforeEach(clearTodos);

test("todo exposes its schema", () => {
	const tool = createTodoTool();
	expect(tool.name).toBe(TODO_NAME);
	expect(tool.parameters).toBe(todoParameters);
});

test("todo replaces the whole list and keeps worktrees separate", () => {
	const tool = createTodoTool();
	const first = JSON.parse(
		(tool.execute!(call({ items: [item("one"), item("two", "completed")] }), ctx()) as { output: string }).output,
	);
	expect(first.ok).toBe(true);
	expect(first.total).toBe(2);
	expect(first.pending).toBe(1);
	expect(first.completed).toBe(1);
	expect(first.inProgress).toBe(0);
	expect(todoList(ctx().worktree)).toEqual([item("one"), item("two", "completed")]);

	const second = JSON.parse(
		(tool.execute!(call({ items: [item("three", "in_progress")] }), ctx()) as { output: string }).output,
	);
	expect(second.items).toEqual([item("three", "in_progress")]);
	expect(second.inProgress).toBe(1);
	expect(todoList(ctx().worktree)).toEqual([item("three", "in_progress")]);

	tool.execute!(call({ items: [item("other")] }), ctx("/tmp/wt-b"));
	expect(todoList("/tmp/wt-b")).toEqual([item("other")]);
	expect(todoList(ctx().worktree)).toEqual([item("three", "in_progress")]);
});

test("todo refuses a second in_progress item", () => {
	const tool = createTodoTool();
	const result = tool.execute!(
		call({ items: [item("a", "in_progress"), item("b", "in_progress")] }),
		ctx(),
	) as { output: string; failed: boolean };
	expect(JSON.parse(result.output)).toEqual({ ok: false, reason: "todo allows only one in_progress item; got 2" });
	expect(result.failed).toBe(true);
	expect(todoList(ctx().worktree)).toEqual([]);
});

test("todo refuses missing, malformed, too many and too long items", () => {
	const tool = createTodoTool();
	const cases: Array<[unknown, string]> = [
		[{}, "todo needs an items array"],
		[{ items: "no" }, "todo needs an items array"],
		[{ items: [3] }, "todo item 0 needs a text and a status"],
		[{ items: [item("")] }, "todo item 0 needs a non-empty text and a status of pending, in_progress or completed"],
		[{ items: [{ text: "x", status: "doing" }] }, "todo item 0 needs a non-empty text and a status of pending, in_progress or completed"],
		[{ items: [item("x".repeat(MAX_TEXT + 1))] }, `todo item 0 text exceeds ${MAX_TEXT} characters`],
		[{ items: Array.from({ length: MAX_ITEMS + 1 }, () => item("x")) }, `todo accepts at most ${MAX_ITEMS} items; got ${MAX_ITEMS + 1}`],
	];
	for (const [args, reason] of cases) {
		const result = tool.execute!(call(args), ctx()) as { output: string; failed: boolean };
		expect(JSON.parse(result.output)).toEqual({ ok: false, reason });
		expect(result.failed).toBe(true);
	}
});

test("todo refuses malformed arguments and does not change the list", () => {
	const tool = createTodoTool();
	const result = tool.execute!({ id: "1", name: TODO_NAME, args: "[" }, ctx()) as {
		output: string;
		failed: boolean;
	};
	expect(JSON.parse(result.output)).toEqual({ ok: false, reason: "todo arguments must be a JSON object" });
	expect(todoList(ctx().worktree)).toEqual([]);
});

test("todo registry registration adds exactly one tool", () => {
	const registry = new ToolRegistry();
	register(registry);
	expect(registry.names()).toEqual([TODO_NAME]);
});
