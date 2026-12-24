// The goal must reach the model as a system line on every request. These tests
// capture the actual POST body the provider sends, not just the loop's array.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent, Item, Poll } from "../../protocol.ts";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { create } from "../../store/session.ts";
import { clear, pause as pauseGoal, set as setGoal } from "../../store/goal.ts";
import { PermissionGate } from "../permission.ts";
import { streamChat } from "../provider.ts";
import { capture, delta, sse, WIRE } from "../provider/testing.ts";
import type { ToolExecutor } from "../tools/types.ts";
import { ToolRegistry } from "../tools/registry.ts";
import { forceCompact } from "./compact.ts";
import { SessionBus } from "./events.ts";
import { runTurn } from "./turn.ts";

class Store {
	readonly logs = new Map<string, AgentEvent[]>();
	append(id: string, event: AgentEvent): void {
		const log = this.logs.get(id) ?? [];
		log.push({ ...event, seq: log.length + 1 });
		this.logs.set(id, log);
	}
	since(id: string, cursor: number): Poll {
		const log = this.logs.get(id) ?? [];
		return { cursor: Math.max(cursor, log.at(-1)?.seq ?? 0), events: log.filter((e) => e.seq > cursor) };
	}
}

let dir: string;
const realFetch = globalThis.fetch;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-turngoal-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	globalThis.fetch = realFetch;
	rmSync(dir, { recursive: true, force: true });
});

function seat(): { bus: SessionBus; tools: ToolExecutor; gate: PermissionGate } {
	const bus = new SessionBus(new Store());
	return { bus, tools: { specs: () => [] } as unknown as ToolExecutor, gate: {} as never };
}

/** Only chat requests carry a body; the closing usage report lists models without one. */
function bodies(fake: ReturnType<typeof capture>): Record<string, unknown>[] {
	return fake.calls
		.filter((call) => typeof call.init?.body === "string")
		.map((call) => JSON.parse(String(call.init?.body)) as Record<string, unknown>);
}

const firstSystem = (body: Record<string, unknown>): string => {
	const messages = body.messages as { role: string; content: unknown }[];
	return messages[0]?.role === "system" ? String(messages[0].content) : "";
};

const longItems = (): Item[] =>
	Array.from({ length: 20 }, (_, i) => ({
		kind: i % 2 === 0 ? ("user" as const) : ("assistant" as const),
		text: `turn ${i} ${"x".repeat(120)}`,
	}));

async function turn(id: string, text: string, items: Item[], opts: { tool?: boolean } = {}): Promise<Record<string, unknown>[]> {
	const fake = capture();
	fake.install(async () => {
		if (opts.tool && fake.calls.length === 1) {
			return sse([
				delta({ tool_calls: [{ index: 0, id: "c1", function: { name: "read", arguments: "{}" } }] }),
				delta({}, { finish_reason: "tool_calls" }),
				"[DONE]",
			]);
		}
		return sse([delta({ content: "ok" }), "[DONE]"]);
	});
	try {
		const { bus, tools, gate } = seat();
		const useTools = opts.tool
			? new ToolRegistry().register({
					name: "read",
					description: "read",
					execute: () => ({ output: "ok" }),
				})
			: tools;
		const useGate = opts.tool ? new PermissionGate(bus) : gate;
		await runTurn({
			session: id,
			worktree: "/tmp/wt",
			text,
			items,
			wire: () => WIRE,
			stream: streamChat,
			tools: useTools,
			gate: useGate,
			bus,
			signal: new AbortController().signal,
			finish: () => {},
		});
		return bodies(fake);
	} finally {
		fake.restore(realFetch);
	}
}

test("captured body: goal is the first system line, survives compaction, and is gone after clear", async () => {
	const id = create("/work", "goal turn").id;
	setGoal(id, "Land the goal line");
	forceCompact(id); // compaction rewrites history; the goal line is added after it
	const first = await turn(id, "latest question", longItems());
	expect(first.length).toBeGreaterThan(0);
	expect(firstSystem(first[0]!)).toBe("Session goal: Land the goal line");
	expect(JSON.stringify(first[0])).toContain("Session goal: Land the goal line");
	const roles = (first[0]!.messages as { role: string }[]).map((m) => m.role);
	expect(roles.filter((r) => r === "system").length).toBeGreaterThanOrEqual(2); // goal + summary

	clear(id);
	const second = await turn(id, "after clear", []);
	expect(JSON.stringify(second[0])).not.toContain("Session goal:");
	expect(firstSystem(second[0]!)).toBe("");
});

test("captured bodies: every round of a tool turn carries the goal line", async () => {
	const id = create("/work", "goal rounds").id;
	setGoal(id, "Stay visible");
	const sent = await turn(id, "check", [], { tool: true });
	expect(sent.length).toBeGreaterThanOrEqual(2);
	for (const body of sent) expect(firstSystem(body)).toBe("Session goal: Stay visible");
});

test("a paused goal carries no system line; resuming restores the text", async () => {
	const id = create("/work", "paused goal").id;
	setGoal(id, "Hold this");
	pauseGoal(id, true);
	const held = await turn(id, "question while paused", []);
	expect(held.length).toBeGreaterThan(0);
	// The assertion this lane must prove: a paused goal sends NO goal system line.
	expect(JSON.stringify(held[0])).not.toContain("Session goal:");
	expect(firstSystem(held[0]!)).toBe("");

	pauseGoal(id, false);
	const resumed = await turn(id, "question after resume", []);
	expect(firstSystem(resumed[0]!)).toBe("Session goal: Hold this");
	expect(JSON.stringify(resumed[0])).toContain("Session goal: Hold this");
});

test("a paused goal stays absent from every round of a tool turn", async () => {
	const id = create("/work", "paused rounds").id;
	setGoal(id, "Not on the wire");
	pauseGoal(id, true);
	const sent = await turn(id, "check", [], { tool: true });
	expect(sent.length).toBeGreaterThanOrEqual(2);
	for (const body of sent) expect(JSON.stringify(body)).not.toContain("Session goal:");
});
