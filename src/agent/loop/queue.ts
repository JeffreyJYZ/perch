/**
 * A per-session FIFO of prompts. The turn boundary takes one entry; `remove` is the only
 * way to drop a middle one. Every change emits a `queue` event so the page redraws the strip.
 */
import type { Attachment, Item } from "../../protocol.ts";
import type { SessionBus } from "./events.ts";
import type { SessionReference } from "./turn.ts";

export type Delivery = "steer" | "queue";

export interface QueuedPrompt {
	session: string;
	text: string;
	attachments?: Attachment[];
	delivery: Delivery;
	/** Captured when queued; a boundary that cannot reopen the session still runs the prompt. */
	worktree?: string;
	items?: Item[];
	/** References resolved when queued, so a deferred prompt still names its sessions. */
	references?: SessionReference[];
}

export interface QueueItem {
	text: string;
}

/** The wire shape: a queue is a list of prompt texts, nothing else. */
export function itemsOf(list: readonly QueuedPrompt[]): QueueItem[] {
	return list.map(({ text }) => ({ text }));
}

export class PromptQueue {
	readonly #pending = new Map<string, QueuedPrompt[]>();

	constructor(private readonly bus: SessionBus) {}

	list(session: string): readonly QueuedPrompt[] {
		return this.#pending.get(session) ?? [];
	}

	items(session: string): QueueItem[] {
		return itemsOf(this.list(session));
	}

	/** Append and return the one-based position the caller answers with. */
	add(session: string, prompt: QueuedPrompt): number {
		const list = this.#pending.get(session) ?? [];
		list.push(prompt);
		this.#pending.set(session, list);
		this.changed(session);
		return list.length;
	}

	/** Take the head. The caller owes exactly one turn to what it gets back. */
	take(session: string): QueuedPrompt | undefined {
		const list = this.#pending.get(session);
		if (!list?.length) return undefined;
		const head = list.shift()!;
		this.changed(session);
		return head;
	}

	remove(session: string, at: unknown): QueueItem[] {
		if (typeof at !== "number" || !Number.isInteger(at)) {
			throw new Error("queue.remove needs an index");
		}
		const list = this.#pending.get(session);
		if (!list || at < 0 || at >= list.length) throw new Error(`no queued prompt at ${at}`);
		list.splice(at, 1);
		this.changed(session);
		return this.items(session);
	}

	/** Reorder two pending entries. Both indexes must name entries that exist right now. */
	move(session: string, from: unknown, to: unknown): QueueItem[] {
		const list = this.#pending.get(session) ?? [];
		if (
			typeof from !== "number" ||
			typeof to !== "number" ||
			!Number.isInteger(from) ||
			!Number.isInteger(to) ||
			from < 0 ||
			to < 0 ||
			from >= list.length ||
			to >= list.length
		) {
			throw new Error("queue.move needs two in-range indexes");
		}
		const [prompt] = list.splice(from, 1);
		list.splice(to, 0, prompt!);
		this.#pending.set(session, list);
		this.changed(session);
		return this.items(session);
	}

	/** Bring one pending entry to the head as a steer, so the next boundary takes it first. */
	steer(session: string, at: unknown): QueueItem[] {
		const list = this.#pending.get(session) ?? [];
		if (typeof at !== "number" || !Number.isInteger(at) || at < 0 || at >= list.length) {
			throw new Error("queue.steer needs a queued prompt");
		}
		const [prompt] = list.splice(at, 1);
		list.unshift({ ...prompt!, delivery: "steer" });
		this.#pending.set(session, list);
		this.changed(session);
		return this.items(session);
	}

	/**
	 * Reinsert a removed prompt at `at`, clamped to the list. Undo is backend state: the
	 * strip sends back the text (and index) it removed, never a private client copy.
	 */
	restore(session: string, at: unknown, text: unknown, delivery?: unknown): QueueItem[] {
		if (typeof text !== "string" || text.length === 0) {
			throw new Error("queue.restore needs the prompt text");
		}
		const list = this.#pending.get(session) ?? [];
		const wanted = typeof at === "number" && Number.isInteger(at) ? at : list.length;
		const index = Math.max(0, Math.min(wanted, list.length));
		list.splice(index, 0, {
			session,
			text,
			delivery: delivery === "queue" ? "queue" : "steer",
		});
		this.#pending.set(session, list);
		this.changed(session);
		return this.items(session);
	}

	/** A deleted session leaves no queue behind; there is no page to tell. */
	drop(session: string): void {
		this.#pending.delete(session);
	}

	private changed(session: string): void {
		this.bus.emit(session, { type: "queue", items: this.items(session) });
	}
}
