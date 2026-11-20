import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../protocol.ts";
import { SessionBus } from "./loop/events.ts";
import type { Stream } from "./loop/round.ts";
import { runTurn } from "./loop/turn.ts";
import { PermissionGate } from "./permission.ts";
import { ToolRegistry } from "./tools/registry.ts";

class Store {
	readonly logs = new Map<string, AgentEvent[]>();

	append(id: string, event: AgentEvent): void {
		const log = this.logs.get(id) ?? [];
		log.push({ ...event, seq: log.length + 1 });
		this.logs.set(id, log);
	}

	since(id: string, cursor: number): Poll {
		const log = this.logs.get(id) ?? [];
		return {
			cursor: Math.max(cursor, log.at(-1)?.seq ?? 0),
			events: log.filter((event) => event.seq > cursor),
		};
	}
}

function seat() {
	const store = new Store();
	const bus = new SessionBus(store);
	const gate = new PermissionGate(bus);
	const tools = new ToolRegistry().register({
		name: "read",
		description: "read a file",
		execute: (call) => ({ output: `ok: ${call.id}` }),
	});
	return { store, bus, gate, tools };
}

test("a two-round turn answers every tool call and carries its result forward", async () => {
	const { bus, gate, tools } = seat();
	const seen: unknown[][] = [];
	const specSets: unknown[][] = [];
	const stream: Stream = async function* (_wire, messages, specs) {
		seen.push([...messages]);
		specSets.push([...specs]);
		if (seen.length === 1) {
			yield { type: "text", text: "checking" };
			yield { type: "tool_calls", calls: [{ id: "c1", name: "read", args: '{"path":"a"}' }] };
			yield { type: "done" };
		} else {
			yield { type: "text", text: "finished" };
			yield { type: "done" };
		}
	};
	const finishes: boolean[] = [];
	await runTurn({
		session: "s",
		worktree: "/tmp/wt",
		text: "look at a",
		items: [],
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: "secret", model: "m" }),
		stream,
		tools,
		gate,
		bus,
		signal: new AbortController().signal,
		finish: (cancelled) => finishes.push(cancelled),
	});
	const events = bus.since("s", 0).events;
	const cards = events.flatMap((event) =>
		event.type === "item" && event.item.kind === "tool" ? [event.item] : [],
	);
	expect(cards.map((card) => card.status)).toEqual(["running", "ok"]);
	expect(events.filter((event) => event.type === "item" && event.item.kind === "assistant")).toHaveLength(2);
	expect(seen[1]?.some((message) => JSON.stringify(message).includes("ok: c1"))).toBe(true);
	expect((specSets[0] ?? []).length).toBe(1);
	expect(finishes).toEqual([false]);
});

test("at the round cap one final request without tools produces the report", async () => {
	const { bus, gate, tools } = seat();
	const specSets: unknown[][] = [];
	const stream: Stream = async function* (_wire, _messages, specs) {
		specSets.push([...specs]);
		if (specSets.length === 1) {
			yield { type: "tool_calls", calls: [{ id: "c1", name: "read", args: "{}" }] };
		} else {
			yield { type: "text", text: "summary" };
			yield { type: "done" };
		}
	};
	await runTurn({
		session: "s",
		worktree: "/tmp/wt",
		text: "loop",
		items: [],
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: "secret", model: "m" }),
		stream,
		tools,
		gate,
		bus,
		signal: new AbortController().signal,
		maxRounds: 1,
		finish: () => {},
	});
	expect(specSets).toHaveLength(2);
	expect(specSets[1]).toEqual([]);
	const notes = bus.since("s", 0).events.filter((event) => event.type === "note");
	expect(notes.map((event) => (event.type === "note" ? event.text : ""))).toContain(
		"step limit reached; asking for a written report",
	);
});
