/**
 * Session-scoped turns. `prompt` starts one and returns; the page reads its events by polling.
 * A generation check keeps a late finish from removing a newer turn for the same session.
 * A prompt sent while a turn runs lands in that session's FIFO instead of being refused; the
 * finish hook takes the head and sends it through the same `prompt` path a typed prompt takes.
 */
import type { Attachment, Decision, Item, PermissionRequest } from "../protocol.ts";
import { PermissionGate } from "./permission.ts";
import { limitEvent, watchLimits } from "./provider/limit.ts";
import { SessionBus } from "./loop/events.ts";
import { PromptQueue, type Delivery, type QueueItem, type QueuedPrompt } from "./loop/queue.ts";
import { runTurn, type SessionReference, type TurnDeps } from "./loop/turn.ts";
import type { Stream, Wire } from "./loop/round.ts";
import type { ToolExecutor } from "./tools/types.ts";
import * as sessions from "../store/session.ts";
import { forgetContext, rememberRequest } from "../rpc/session-context.ts";

export interface LoopDeps {
	bus: SessionBus;
	gate: PermissionGate;
	tools: ToolExecutor;
	stream: Stream;
	wire: () => Wire;
	maxRounds?: number;
	/** Reopen a session before a queued turn starts, so it sees the turn that just ended. */
	prepare?: (session: string) => { worktree: string; items: Item[] };
}

export interface PromptArgs {
	session: string;
	text: string;
	worktree: string;
	items: Item[];
	attachments?: Attachment[];
	delivery?: Delivery;
	references?: SessionReference[];
}

export interface PromptResult {
	ok: true;
	queued: boolean;
	position?: number;
}

export class AgentLoop {
	readonly #active = new Map<string, AbortController>();
	readonly #queue: PromptQueue;
	readonly #prepare: (session: string) => { worktree: string; items: Item[] };
	#generation = 0;

	constructor(private readonly deps: LoopDeps) {
		this.#queue = new PromptQueue(deps.bus);
		this.#prepare =
			deps.prepare ??
			((session) => {
				const { meta, items } = sessions.open(session);
				return { worktree: meta.worktree, items };
			});
	}

	running(session: string): boolean {
		return this.#active.has(session);
	}

	/**
	 * `steer` and `queue` share one FIFO. Steer is the implicit "deliver when this turn ends";
	 * queue is the explicit, positioned one the person can see and reorder by removing.
	 * Neither jumps the other: both leave in arrival order at the same boundary.
	 */
	prompt(args: PromptArgs): PromptResult {
		if (this.#active.has(args.session)) {
			const position = this.#queue.add(args.session, {
				session: args.session,
				text: args.text,
				attachments: args.attachments,
				delivery: args.delivery ?? "steer",
				worktree: args.worktree,
				items: args.items,
				references: args.references,
			});
			return { ok: true, queued: true, position };
		}
		this.start(args);
		return { ok: true, queued: false };
	}

	queueItems(session: string): QueueItem[] {
		return this.#queue.items(session);
	}

	queueRemove(session: string, at: unknown): QueueItem[] {
		return this.#queue.remove(session, at);
	}

	queueMove(session: string, from: unknown, to: unknown): QueueItem[] {
		return this.#queue.move(session, from, to);
	}

	queueSteer(session: string, at: unknown): QueueItem[] {
		return this.#queue.steer(session, at);
	}

	queueRestore(session: string, at: unknown, text: unknown, delivery?: unknown): QueueItem[] {
		return this.#queue.restore(session, at, text, delivery);
	}

	private start(args: PromptArgs): void {
		const { bus } = this.deps;
		const upstream = this.deps.stream;
		const controller = new AbortController();
		const generation = ++this.#generation;
		this.#active.set(args.session, controller);
		bus.emit(args.session, { type: "status", turn: "running" });
		let finished = false;
		const turn: TurnDeps = {
			session: args.session,
			worktree: args.worktree,
			text: args.text,
			items: args.items,
			attachments: args.attachments,
			references: args.references,
			wire: this.deps.wire,
			// Snapshot before start: the request sent, never a wire object or header.
			stream: (wire, messages, tools, signal) => {
				rememberRequest(args.session, messages);
				return watchLimits(upstream(wire, messages, tools, signal), (info) =>
					bus.emit(args.session, limitEvent(info)),
				);
			},
			tools: this.deps.tools,
			gate: this.deps.gate,
			bus,
			signal: controller.signal,
			maxRounds: this.deps.maxRounds,
			finish: (cancelled) => {
				if (finished || generation !== this.#generation) return;
				finished = true;
				if (this.#active.get(args.session) === controller) {
					this.#active.delete(args.session);
				}
				bus.emit(args.session, { type: "status", turn: "idle" });
				if (cancelled) bus.emit(args.session, { type: "note", text: "turn cancelled" });
				// Cancellation keeps the queue; only the boundary decides when its head runs.
				void this.drain(args.session);
			},
		};
		void runTurn(turn).catch((error: unknown) => {
			const text = error instanceof Error ? error.message : String(error);
			bus.emit(args.session, { type: "note", text: `turn failed: ${text}` });
			turn.finish(true);
		});
	}

	private drain(session: string): void {
		const next: QueuedPrompt | undefined = this.#queue.take(session);
		if (!next) return;
		let worktree = next.worktree ?? "";
		let items = next.items ?? [];
		try {
			const fresh = this.#prepare(next.session);
			worktree = fresh.worktree;
			items = fresh.items;
		} catch {
			// The prompt keeps the state captured when it was queued; it still runs once.
		}
		this.prompt({
			session: next.session,
			text: next.text,
			worktree,
			items,
			attachments: next.attachments,
			delivery: next.delivery,
			references: next.references,
		});
	}

	cancel(session: string): void {
		const controller = this.#active.get(session);
		if (controller) {
			this.deps.gate.cancel(session);
			controller.abort();
			return;
		}
		this.deps.bus.emit(session, { type: "status", turn: "idle" });
		this.deps.bus.emit(session, { type: "note", text: "no turn is running" });
	}

	answer(id: string, request: PermissionRequest, decision: Decision): boolean {
		if (request.id !== id) return false;
		return this.deps.gate.answer(id, decision);
	}

	forget(session: string): void {
		this.#active.get(session)?.abort();
		this.#active.delete(session);
		this.#queue.drop(session);
		this.deps.gate.forget(session);
		forgetContext(session);
	}
}
