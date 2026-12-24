// Plan is a tool-loop restriction, not a prompt. These tests use the same exported
// predicate the loop uses, so the matrix and the enforcement cannot drift apart.

import { expect, test } from "bun:test";
import type { Item, ToolMode } from "../../protocol.ts";

/** Only the tool card is emitted by runToolCalls; the union's other kinds never are. */
type ToolItem = Extract<Item, { kind: "tool" }>;
import { PermissionGate } from "../permission.ts";
import {
	MUTATING_TOOLS,
	isMutatingTool,
	modePatch,
	planRefusal,
	toolModeOf,
} from "./mode.ts";
import { runToolCalls } from "../loop/tools.ts";
import type { ToolExecutor } from "./types.ts";

// ---- the predicate, as the one place both the loop and these tests read ----

test("plan refuses every mutating tool", () => {
	for (const name of ["write", "edit", "patch", "bash", "execute"]) {
		expect(isMutatingTool(name)).toBe(true);
	}
});

test("read-only tools stay allowed in plan", () => {
	for (const name of ["read", "glob", "grep", "search", "fetch", "todo", "skill", "ask", "jobs", "schedule"]) {
		expect(isMutatingTool(name)).toBe(false);
	}
});

test("the mutating list is short and every entry is a real tool name", () => {
	expect([...MUTATING_TOOLS]).toEqual(["write", "edit", "patch", "bash", "execute"]);
});

test("the refusal names Plan and the tool it refused", () => {
	const text = planRefusal("write");
	expect(text).toContain("Plan mode");
	expect(text).toContain('"write"');
	expect(text).toContain("read-only");
});

test("mode normalizes to build unless the file says plan", () => {
	expect(toolModeOf("plan")).toBe("plan");
	expect(toolModeOf("build")).toBe("build");
	expect(toolModeOf("yolo")).toBe("build");
	expect(toolModeOf(undefined)).toBe("build");
});

test("the saved mode drops to build and carries every other save forward", () => {
	expect(modePatch({}, "plan")).toEqual({ mode: "plan" });
	expect(modePatch({ mode: "plan" }, "build")).toEqual({ mode: "plan" });
	expect(modePatch({ mode: "build" }, "plan")).toEqual({});
	expect(modePatch({ mode: "yolo" }, "plan")).toEqual({});
	expect(modePatch({ model: "a/b" }, "build")).toEqual({});
});

// ---- enforced where tools run ----

interface Run {
	ran: string[];
	cards: ToolItem[];
	messages: unknown[];
	asked: string[];
}

async function run(mode: ToolMode, calls: { id: string; name: string }[], needsApproval = false): Promise<Run> {
	const out: Run = { ran: [], cards: [], messages: [], asked: [] };
	const tools = {
		specs: () => [],
		describe: (name: string) => ({ name, description: name, needsApproval }),
		call: async (call: { name: string }) => {
			out.ran.push(call.name);
			return { output: "done" };
		},
	} as unknown as ToolExecutor;
	const gate = new PermissionGate({
		emit(_session, input) {
			if (input.type === "permission") out.asked.push(input.request.tool);
		},
	});
	await runToolCalls({
		calls: calls.map((call) => ({ ...call, args: "{}" })),
		tools,
		gate,
		session: "s",
		worktree: "/tmp/wt",
		signal: new AbortController().signal,
		bus: {
			emit(_session: string, event: { type: string; item?: Item }) {
				if (event.type === "item" && event.item?.kind === "tool") out.cards.push(event.item);
			},
		} as never,
		messages: out.messages,
		mode,
	});
	return out;
}

test("plan refuses write and bash: neither runs, and the model reads the refusal", async () => {
	const result = await run("plan", [
		{ id: "c1", name: "write" },
		{ id: "c2", name: "bash" },
	]);
	expect(result.ran).toEqual([]);
	expect(result.cards.map((card) => card.status)).toEqual(["running", "refused", "running", "refused"]);
	const messages = result.messages as { role: string; tool_call_id: string; content: string }[];
	expect(messages[0]?.role).toBe("tool");
	expect(messages[0]?.tool_call_id).toBe("c1");
	expect(messages[0]?.content).toContain("Plan mode refused");
	expect(messages[0]?.content).toContain('"write"');
	expect(messages[1]?.content).toContain('"bash"');
});

test("plan still runs read and fetch", async () => {
	const result = await run("plan", [
		{ id: "c1", name: "read" },
		{ id: "c2", name: "fetch" },
	]);
	expect(result.ran).toEqual(["read", "fetch"]);
	expect(result.cards.map((card) => card.status)).toEqual(["running", "ok", "running", "ok"]);
});

test("build runs write and bash exactly as before", async () => {
	const result = await run("build", [
		{ id: "c1", name: "write" },
		{ id: "c2", name: "bash" },
	]);
	expect(result.ran).toEqual(["write", "bash"]);
});

test("plan refuses before an approval card is drawn", async () => {
	const result = await run("plan", [{ id: "c1", name: "write" }], true);
	expect(result.asked).toEqual([]);
	expect(result.ran).toEqual([]);
	expect(result.cards.at(-1)?.status).toBe("refused");
});
