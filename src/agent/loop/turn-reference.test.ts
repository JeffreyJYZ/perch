// A referenced session reaches the model as one system line on every request. These
// tests capture the actual POST body the provider sends, not just the loop's array.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent, Item, Poll } from "../../protocol.ts";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { create } from "../../store/session.ts";
import { PermissionGate } from "../permission.ts";
import { streamChat } from "../provider.ts";
import { capture, delta, sse, WIRE } from "../provider/testing.ts";
import type { ToolExecutor } from "../tools/types.ts";
import { ToolRegistry } from "../tools/registry.ts";
import { forceCompact } from "./compact.ts";
import { SessionBus } from "./events.ts";
import { runTurn, type SessionReference } from "./turn.ts";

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
	dir = mkdtempSync(join(tmpdir(), "perch-turnref-"));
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

const refs: SessionReference[] = [
	{ id: "ref-1", title: "Alpha", worktree: "/work/alpha" },
	{ id: "ref-2", title: "Beta", worktree: "/work/beta" },
];

async function turn(
	id: string,
	text: string,
	items: Item[],
	references?: SessionReference[],
	opts: { tool?: boolean } = {},
): Promise<Record<string, unknown>[]> {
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
		await runTurn({
			session: id,
			worktree: "/tmp/wt",
			text,
			items,
			references,
			wire: () => WIRE,
			stream: streamChat,
			tools: useTools,
			gate: opts.tool ? new PermissionGate(bus) : gate,
			bus,
			signal: new AbortController().signal,
			finish: () => {},
		});
		return bodies(fake);
	} finally {
		fake.restore(realFetch);
	}
}

test("captured body: the reference line names title and worktree and survives compaction", async () => {
	const id = create("/work", "reference turn").id;
	forceCompact(id); // a fold rewrites history; the reference line is added after it
	const first = await turn(id, "latest question", longItems(), refs);
	expect(first.length).toBeGreaterThan(0);
	expect(firstSystem(first[0]!)).toBe(
		"Referenced sessions: Alpha (ref-1) · /work/alpha; Beta (ref-2) · /work/beta",
	);
	expect(JSON.stringify(first[0])).toContain("/work/beta");
});

test("captured bodies: with no references the line is absent", async () => {
	const id = create("/work", "plain turn").id;
	const sent = await turn(id, "plain question", [], undefined);
	expect(sent.length).toBeGreaterThan(0);
	expect(JSON.stringify(sent[0])).not.toContain("Referenced sessions:");
	expect(firstSystem(sent[0]!)).toBe("");
});

test("captured bodies: every round of a tool turn carries the reference line", async () => {
	const id = create("/work", "reference rounds").id;
	const sent = await turn(id, "check", [], refs, { tool: true });
	expect(sent.length).toBeGreaterThanOrEqual(2);
	for (const body of sent) {
		expect(firstSystem(body)).toBe(
			"Referenced sessions: Alpha (ref-1) · /work/alpha; Beta (ref-2) · /work/beta",
		);
	}
});
