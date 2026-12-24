/** Wave 45 queue lane: move/steer refusals and the boundary's next take. */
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

async function waitFor(check: () => boolean): Promise<void> {
	for (let i = 0; i < 100 && !check(); i++) await Bun.sleep(1);
}

test("move reorders pending prompts and refuses both out-of-range indexes verbatim", () => {
	const queue = new PromptQueue(new SessionBus(new Store()));
	for (const text of ["a", "b", "c"]) {
		queue.add("s", { session: "s", text, delivery: "queue" });
	}
	expect(queue.move("s", 0, 2)).toEqual([{ text: "b" }, { text: "c" }, { text: "a" }]);
	expect(() => queue.move("s", 0, 3)).toThrow("queue.move needs two in-range indexes");
	expect(() => queue.move("s", -1, 1)).toThrow("queue.move needs two in-range indexes");
	expect(() => queue.move("s", "0", 1)).toThrow("queue.move needs two in-range indexes");
	expect(queue.items("s")).toEqual([{ text: "b" }, { text: "c" }, { text: "a" }]);
});

test("steer moves one entry to the head marked steer; an empty queue refuses verbatim", () => {
	const queue = new PromptQueue(new SessionBus(new Store()));
	expect(() => queue.steer("empty", 0)).toThrow("queue.steer needs a queued prompt");
	for (const text of ["a", "b", "c"]) {
		queue.add("s", { session: "s", text, delivery: "queue" });
	}
	expect(queue.steer("s", 1)).toEqual([{ text: "b" }, { text: "a" }, { text: "c" }]);
	expect(queue.list("s")[0]).toMatchObject({ text: "b", delivery: "steer" });
	expect(queue.list("s")[1]).toMatchObject({ text: "a", delivery: "queue" });
	expect(() => queue.steer("s", 9)).toThrow("queue.steer needs a queued prompt");
});

test("a steered entry is the next one the turn takes at the boundary", async () => {
	const { stream, release, rounds } = heldStream();
	const { bus, loop } = makeLoop(stream);
	loop.prompt({ session: "s", text: "first", worktree: "/tmp/wt", items: [] });
	loop.prompt({ session: "s", text: "a", worktree: "/tmp/wt", items: [], delivery: "queue" });
	loop.prompt({ session: "s", text: "b", worktree: "/tmp/wt", items: [], delivery: "queue" });
	loop.prompt({ session: "s", text: "c", worktree: "/tmp/wt", items: [], delivery: "queue" });
	expect(loop.queueSteer("s", 1)).toEqual([{ text: "b" }, { text: "a" }, { text: "c" }]);
	release();
	await waitFor(() => rounds() === 4 && !loop.running("s"));
	await Bun.sleep(5);
	expect(
		textsOf(bus, "s"),
		"a steered entry is the next one the turn takes at the boundary",
	).toEqual(["first", "b", "a", "c"]);
	const starts = bus
		.since("s", 0)
		.events.filter((event) => event.type === "status" && event.turn === "running");
	expect(starts, "each of the four prompts still starts exactly one turn").toHaveLength(4);
	expect(loop.queueItems("s")).toEqual([]);
	loop.forget("s");
});
