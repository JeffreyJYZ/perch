/**
 * Per-session event bus. The page reads turns by polling with a cursor, so every event must carry a
 * seq that increases by one from the session's first event. The store owns the durable log; this
 * bus keeps a small in-memory tail as a fallback for a poll whose cursor is behind it.
 */
import type { AgentEvent, Poll } from "../../protocol.ts";

export type EventInput = AgentEvent extends infer T
	? T extends AgentEvent
		? Omit<T, "seq" | "at">
		: never
	: never;

export interface EventStore {
	append(id: string, event: AgentEvent): void;
	since(id: string, cursor: number): Poll;
}

/** The newest seq the store has. `since(0)` keeps its cursor at the log's last seq. */
export function tailCursor(store: EventStore, id: string): number {
	return store.since(id, 0).cursor;
}

export class SessionBus {
	readonly #seq = new Map<string, number>();
	readonly #recent = new Map<string, AgentEvent[]>();

	constructor(
		private readonly store: EventStore,
		private readonly limit = 200,
	) {}

	/** Continue the store's numbering after a reload instead of restarting at one. */
	#start(id: string): number {
		let seq = this.#seq.get(id);
		if (seq === undefined) {
			const poll = this.store.since(id, 0);
			seq = poll.cursor;
			this.#seq.set(id, seq);
			this.#recent.set(id, poll.events.slice(-this.limit));
		}
		return seq;
	}

	emit(id: string, input: EventInput): AgentEvent {
		const seq = this.#start(id) + 1;
		this.#seq.set(id, seq);
		const event = { ...input, seq, at: Date.now() } as AgentEvent;
		this.store.append(id, event);
		const recent = this.#recent.get(id) ?? [];
		recent.push(event);
		if (recent.length > this.limit) recent.shift();
		this.#recent.set(id, recent);
		return event;
	}

	/** The store answers polls across a reload; the tail covers a store that lost the cursor. */
	since(id: string, cursor: number): Poll {
		const poll = this.store.since(id, cursor);
		if (poll.events.length > 0 || cursor >= this.#start(id)) return poll;
		const events = (this.#recent.get(id) ?? []).filter((event) => event.seq > cursor);
		return { cursor: events.at(-1)?.seq ?? cursor, events };
	}

	cursor(id: string): number {
		return this.#start(id);
	}

	/** Forget the in-memory numbering when a session is deleted. */
	clear(id: string): void {
		this.#seq.delete(id);
		this.#recent.delete(id);
	}
}
