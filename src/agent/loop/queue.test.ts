/** Queued prompts are never refused, never lost, and never run twice. */
import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../../protocol.ts";
import { AgentLoop } from "../loop.ts";
import { SessionBus } from "./events.ts";
import { PromptQueue } from "./queue.ts";
import { PermissionGate } from "../permission.ts";
import { ToolRegistry } from "../tools/registry.ts";
import type { Stream } from "./round.ts";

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

async function waitFor(check: () => boolean): Promise<void> {
	for (let i = 0; i < 100 && !check(); i++) await Bun.sleep(1);
}

function heldStream() {
	let release!: () => void;
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	let rounds = 0;
	const stream: Stream = async function* (_wire, _messages, _tools, signal) {
		rounds++;
		await Promise.race([
			held,
			new Promise<void>((resolve) => {
				if (signal.aborted) resolve();
				else signal.addEventListener("abort", () => resolve(), { once: true });
			}),
		]);
		if (signal.aborted) return;
		yield { type: "text", text: `reply-${rounds}` };
		yield { type: "done" };
	};
	return { stream, release: () => release(), rounds: () => rounds };
}

function makeLoop(stream: Stream) {
	const bus = new SessionBus(new Store());
	const loop = new AgentLoop({
		bus,
		gate: new PermissionGate(bus),
		tools: new ToolRegistry(),
		stream,
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: "secret", model: "m" }),
		prepare: () => ({ worktree: "/tmp/wt", items: [] }),
	});
	return { bus, loop };
}

function textsOf(bus: SessionBus, session: string): string[] {
	return bus
		.since(session, 0)
		.events.filter((event) => event.type === "item" && event.item.kind === "user")
		.map((event) => (event.type === "item" && event.item.kind === "user" ? event.item.text : ""));
}

test("queue add answers a position, remove drops exactly one, and both emit the shape", () => {
	const bus = new SessionBus(new Store());
	const queue = new PromptQueue(bus);
	expect(queue.add("s", { session: "s", text: "a", delivery: "queue" })).toBe(1);
	expect(queue.add("s", { session: "s", text: "b", delivery: "steer" })).toBe(2);
	const events = bus.since("s", 0).events.filter((event) => event.type === "queue");
	expect(events.map((event) => (event.type === "queue" ? event.items : []))).toEqual([
		[{ text: "a" }],
		[{ text: "a" }, { text: "b" }],
	]);
	expect(queue.remove("s", 0)).toEqual([{ text: "b" }]);
	expect(() => queue.remove("s", 1)).toThrow("no queued prompt at 1");
	expect(() => queue.remove("s", undefined)).toThrow("queue.remove needs an index");
});

test("a prompt sent during a turn is queued with a position and a queue event", async () => {
	const { stream, release } = heldStream();
	const { bus, loop } = makeLoop(stream);
	loop.prompt({ session: "s", text: "first", worktree: "/tmp/wt", items: [] });
	expect(loop.running("s")).toBe(true);
	expect(loop.prompt({ session: "s", text: "second", worktree: "/tmp/wt", items: [] })).toEqual({
		ok: true,
		queued: true,
		position: 1,
	});
	const events = bus.since("s", 0).events.filter((event) => event.type === "queue");
	expect(events.at(-1)).toMatchObject({ type: "queue", items: [{ text: "second" }] });
	release();
	await waitFor(() => !loop.running("s"));
	loop.forget("s");
});

test("queued prompts run once each at the boundary through the same turn path", async () => {
	const { stream, release, rounds } = heldStream();
	const { bus, loop } = makeLoop(stream);
	loop.prompt({ session: "s", text: "first", worktree: "/tmp/wt", items: [] });
	loop.prompt({ session: "s", text: "second", worktree: "/tmp/wt", items: [], delivery: "queue" });
	loop.prompt({ session: "s", text: "third", worktree: "/tmp/wt", items: [], delivery: "steer" });
	release();
	await waitFor(() => rounds() === 3 && !loop.running("s"));
	await Bun.sleep(5);
	const texts = textsOf(bus, "s");
	expect(texts, "each queued prompt runs exactly once at the turn boundary").toEqual([
		"first",
		"second",
		"third",
	]);
	const starts = bus.since("s", 0).events.filter(
		(event) => event.type === "status" && event.turn === "running",
	);
	expect(starts).toHaveLength(3);
	expect(loop.queueItems("s")).toEqual([]);
});

test("idle delivery queue runs at once; a cancelled turn still drains its head, delete drops the rest", async () => {
	const { stream, release } = heldStream();
	const { bus, loop } = makeLoop(stream);
	expect(
		loop.prompt({ session: "s", text: "now", worktree: "/tmp/wt", items: [], delivery: "queue" }),
	).toEqual({ ok: true, queued: false });
	loop.prompt({ session: "s", text: "later", worktree: "/tmp/wt", items: [] });
	loop.prompt({ session: "s", text: "held", worktree: "/tmp/wt", items: [] });
	loop.cancel("s");
	await waitFor(() => textsOf(bus, "s").includes("later"));
	// Cancelling did not discard the queue: its head took the boundary, the tail waits.
	expect(loop.queueItems("s")).toEqual([{ text: "held" }]);
	expect(loop.running("s")).toBe(true);
	loop.forget("s");
	expect(loop.queueItems("s")).toEqual([]);
	release();
});
