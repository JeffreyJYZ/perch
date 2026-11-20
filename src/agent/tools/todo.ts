/** todo: an in-memory list per worktree. A write replaces the whole list. */
import type { ToolRegistry } from "./registry.ts";
import { parseArgs, type ToolCall, type ToolContext, type ToolInfo, type ToolResult } from "./types.ts";
import { okResult, refuse } from "./web/result.ts";

export const TODO_NAME = "todo";
export const MAX_ITEMS = 25;
export const MAX_TEXT = 200;
export type TodoStatus = "pending" | "in_progress" | "completed";
export interface TodoItem {
	text: string;
	status: TodoStatus;
}

/** ToolContext carries a worktree but no session id, so that is the per-session key. */
const lists = new Map<string, TodoItem[]>();

/** Monotonic write count. A read or a page refresh never moves it. */
let revisions = 0;

export function todoRevision(): number {
	return revisions;
}

export function todoList(worktree: string): TodoItem[] {
	return lists.get(worktree)?.map((item) => ({ ...item })) ?? [];
}

export function clearTodos(): void {
	lists.clear();
	revisions = 0;
}

export const todoParameters = {
	type: "object",
	properties: {
		items: {
			type: "array",
			description: `The complete list. Replaces the previous list. At most ${MAX_ITEMS} items.`,
			items: {
				type: "object",
				properties: {
					text: { type: "string", description: `One task, at most ${MAX_TEXT} characters.` },
					status: { type: "string", enum: ["pending", "in_progress", "completed"] },
				},
				required: ["text", "status"],
				additionalProperties: false,
			},
		},
	},
	required: ["items"],
	additionalProperties: false,
} as const;

function validStatus(value: unknown): value is TodoStatus {
	return value === "pending" || value === "in_progress" || value === "completed";
}

function runTodo(call: ToolCall, ctx: ToolContext): ToolResult {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("todo arguments must be a JSON object");
	}
	if (!Array.isArray(args.items)) return refuse("todo needs an items array");
	const raw = args.items as unknown[];
	if (raw.length > MAX_ITEMS) return refuse(`todo accepts at most ${MAX_ITEMS} items; got ${raw.length}`);

	const items: TodoItem[] = [];
	for (let index = 0; index < raw.length; index++) {
		const entry = raw[index];
		if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
			return refuse(`todo item ${index} needs a text and a status`);
		}
		const candidate = entry as Record<string, unknown>;
		if (typeof candidate.text !== "string" || candidate.text.trim() === "" || !validStatus(candidate.status)) {
			return refuse(`todo item ${index} needs a non-empty text and a status of pending, in_progress or completed`);
		}
		if (candidate.text.length > MAX_TEXT) {
			return refuse(`todo item ${index} text exceeds ${MAX_TEXT} characters`);
		}
		items.push({ text: candidate.text, status: candidate.status });
	}
	const active = items.filter((item) => item.status === "in_progress").length;
	if (active > 1) return refuse(`todo allows only one in_progress item; got ${active}`);

	lists.set(ctx.worktree, items.map((item) => ({ ...item })));
	revisions += 1;
	return okResult({
		items,
		total: items.length,
		pending: items.filter((item) => item.status === "pending").length,
		inProgress: active,
		completed: items.filter((item) => item.status === "completed").length,
	});
}

export function createTodoTool(): ToolInfo {
	return {
		name: TODO_NAME,
		description:
			"Set the todo list for this worktree. Pass the complete list: it replaces the previous one. " +
			`At most ${MAX_ITEMS} items, one in_progress, and each text at most ${MAX_TEXT} characters.`,
		parameters: todoParameters,
		execute: runTodo,
	};
}

export function register(registry: ToolRegistry): void {
	registry.register(createTodoTool());
}
