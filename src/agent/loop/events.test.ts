import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../../protocol.ts";
import { SessionBus, tailCursor } from "./events.ts";

class Store {
	readonly logs = new Map<string, AgentEvent[]>();

	append(id: string, event: AgentEvent): void {
		const log = this.logs.get(id) ?? [];
		log.push({ ...event, seq: log.length + 1 });
		this.logs.set(id, log);
	}

	since(id: string, cursor: number): Poll {
		const log = this.logs.get(id) ?? [];
		const selected = log.filter((event) => event.seq > cursor);
		return { cursor: Math.max(cursor, log.at(-1)?.seq ?? 0), events: selected };
	}
}

const note = (text: string) => ({ type: "note" as const, text });

test("seq starts at one and a poll after a cursor returns only newer events", () => {
	const store = new Store();
	const bus = new SessionBus(store);
	bus.emit("s", note("first"));
	bus.emit("s", note("second"));
	bus.emit("s", note("third"));
	expect(store.logs.get("s")?.map((event) => event.seq)).toEqual([1, 2, 3]);
	expect(bus.since("s", 1).events.map((event) => event.seq)).toEqual([2, 3]);
	expect(bus.since("s", 3).events).toEqual([]);
});

test("a fresh bus continues the log's numbering after a page reload", () => {
	const store = new Store();
	new SessionBus(store).emit("s", note("before"));
	expect(tailCursor(store, "s")).toBe(1);
	const reloaded = new SessionBus(store);
	const event = reloaded.emit("s", note("after"));
	expect(event.seq).toBe(2);
	expect(reloaded.cursor("s")).toBe(2);
	expect(store.logs.get("s")?.map((item) => item.seq)).toEqual([1, 2]);
});

test("the in-memory tail answers a cursor the durable store no longer keeps", () => {
	const store = new Store();
	const bus = new SessionBus(store, 2);
	bus.emit("s", note("one"));
	bus.emit("s", note("two"));
	bus.emit("s", note("three"));
	const older = bus.since("s", 0);
	expect(older.events.length).toBe(3);
	store.logs.get("s")?.splice(0);
	expect(bus.since("s", 1).events.map((event) => event.seq)).toEqual([2, 3]);
});
