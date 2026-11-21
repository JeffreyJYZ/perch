/** Wave 52 queue lane: restore puts a removed prompt back at its original index. */
import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../../protocol.ts";
import { SessionBus } from "./events.ts";
import { PromptQueue } from "./queue.ts";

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

function queue(): PromptQueue {
	return new PromptQueue(new SessionBus(new Store()));
}

test("remove then restore puts the item back at its original index", () => {
	const q = queue();
	for (const text of ["a", "b", "c"]) q.add("s", { session: "s", text, delivery: "queue" });
	expect(q.remove("s", 1)).toEqual([{ text: "a" }, { text: "c" }]);
	expect(q.restore("s", 1, "b")).toEqual([{ text: "a" }, { text: "b" }, { text: "c" }]);
	expect(q.items("s"), "restore returns the item to its original index").toEqual([
		{ text: "a" },
		{ text: "b" },
		{ text: "c" },
	]);
});

test("restore clamps a non-number or out-of-range index to the list", () => {
	const q = queue();
	q.add("s", { session: "s", text: "a", delivery: "queue" });
	q.add("s", { session: "s", text: "b", delivery: "queue" });
	expect(q.restore("s", 99, "z")).toEqual([{ text: "a" }, { text: "b" }, { text: "z" }]);
	expect(q.restore("s", -4, "y")).toEqual([{ text: "y" }, { text: "a" }, { text: "b" }, { text: "z" }]);
	expect(q.restore("s", undefined, "t")).toEqual([
		{ text: "y" },
		{ text: "a" },
		{ text: "b" },
		{ text: "z" },
		{ text: "t" },
	]);
});

test("restore keeps an explicit delivery and defaults to steer", () => {
	const q = queue();
	q.restore("s", 0, "x", "queue");
	q.restore("s", 0, "y");
	expect(q.list("s")[0]).toMatchObject({ text: "y", delivery: "steer" });
	expect(q.list("s")[1]).toMatchObject({ text: "x", delivery: "queue" });
});

test("restore with missing or empty text refuses verbatim and leaves the queue alone", () => {
	const q = queue();
	q.add("s", { session: "s", text: "a", delivery: "queue" });
	expect(() => q.restore("s", 0, "")).toThrow("queue.restore needs the prompt text");
	expect(() => q.restore("s", 0, undefined)).toThrow("queue.restore needs the prompt text");
	expect(() => q.restore("s", 0, 42)).toThrow("queue.restore needs the prompt text");
	expect(q.items("s")).toEqual([{ text: "a" }]);
});

test("restore emits one queue event carrying the redrawn items", () => {
	const bus = new SessionBus(new Store());
	const q = new PromptQueue(bus);
	q.add("s", { session: "s", text: "a", delivery: "queue" });
	q.remove("s", 0);
	q.restore("s", 0, "a");
	const events = bus.since("s", 0).events.filter((event) => event.type === "queue");
	expect(events.at(-1)).toMatchObject({ type: "queue", items: [{ text: "a" }] });
});
