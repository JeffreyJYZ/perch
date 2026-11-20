import { expect, test } from "bun:test";
import type { AgentEvent, Item, ModelInfo, Poll } from "../../protocol.ts";
import { forceCompact, TAIL } from "./compact.ts";
import { SessionBus } from "./events.ts";
import { itemsToMessages } from "./messages.ts";
import type { Stream } from "./round.ts";
import { runTurn } from "./turn.ts";
import type { ToolExecutor } from "../tools/types.ts";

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

const wire = { baseUrl: "https://example.test/v1", apiKey: "k", model: "m" };
const listing = async (): Promise<ModelInfo[]> => [{ id: "m", name: "m", context: 500 }];

const manyItems = (): Item[] =>
	Array.from({ length: 40 }, (_, index) =>
		index % 2 === 0
			? { kind: "user" as const, text: `question ${index} ${"x".repeat(200)}` }
			: { kind: "assistant" as const, text: `answer ${index} ${"y".repeat(200)}` },
	);

function seat() {
	const store = new Store();
	const bus = new SessionBus(store);
	const tools = { specs: () => [] } as unknown as ToolExecutor;
	const gate = {} as never;
	return { bus, tools, gate };
}

test("a turn folds an overlong conversation before the request and notes it once", async () => {
	const { bus, tools, gate } = seat();
	const seen: unknown[][] = [];
	const stream: Stream = async function* (_wire, messages) {
		seen.push([...messages]);
		yield { type: "text", text: "ok" };
		yield { type: "done" };
	};
	const items = manyItems();
	await runTurn({
		session: "s",
		worktree: "/tmp/wt",
		text: "latest question",
		items,
		wire: () => wire,
		stream,
		tools,
		gate,
		bus,
		signal: new AbortController().signal,
		listModels: listing,
		finish: () => {},
	});
	const request = seen[0] ?? [];
	const original = itemsToMessages(items);
	original.push({ role: "user", content: "latest question" });
	const full = original.length;
	const tail = Math.min(TAIL, full - 1);
	expect(request.length).toBeLessThan(full);
	expect(request[0]).toMatchObject({ role: "system" });
	expect(request.slice(-tail)).toEqual(original.slice(-tail)); // verbatim, not a rewrite
	expect(request.at(-1)).toEqual({ role: "user", content: "latest question" });
	const notes = bus.since("s", 0).events.filter((event) => event.type === "note");
	expect(notes).toHaveLength(1);
	expect(notes[0]?.type === "note" && notes[0].text).toContain("summary:");
	console.log(`  turn     next request ${full} messages -> ${request.length}`);
});

test("a forced compact folds without a model listing", async () => {
	const { bus, tools, gate } = seat();
	const seen: unknown[][] = [];
	const stream: Stream = async function* (_wire, messages) {
		seen.push([...messages]);
		yield { type: "done" };
	};
	forceCompact("forced");
	await runTurn({
		session: "forced",
		worktree: "/tmp/wt",
		text: "go",
		items: [
			{ kind: "user", text: "earlier" },
			{ kind: "assistant", text: "earlier answer" },
		],
		wire: () => wire,
		stream,
		tools,
		gate,
		bus,
		signal: new AbortController().signal,
		listModels: async () => {
			throw new Error("listing must not be read for a forced fold");
		},
		finish: () => {},
	});
	expect(seen[0]?.[0]).toMatchObject({ role: "system" });
	expect(seen[0]?.at(-1)).toEqual({ role: "user", content: "go" });
});

test("a short turn never asks for a model listing", async () => {
	const { bus, tools, gate } = seat();
	let listed = false;
	const stream: Stream = async function* () {
		yield { type: "done" };
	};
	await runTurn({
		session: "short",
		worktree: "/tmp/wt",
		text: "hi",
		items: [],
		wire: () => wire,
		stream,
		tools,
		gate,
		bus,
		signal: new AbortController().signal,
		listModels: async () => {
			listed = true;
			return [];
		},
		finish: () => {},
	});
	expect(listed).toBe(false);
});
