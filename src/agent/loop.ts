/**
 * Session-scoped turns. `prompt` starts one and returns; the page reads its events by polling.
 * A generation check keeps a late finish from removing a newer turn for the same session.
 */
import type { Attachment, Decision, Item, PermissionRequest } from "../protocol.ts";
import { PermissionGate } from "./permission.ts";
import { SessionBus } from "./loop/events.ts";
import { runTurn, type TurnDeps } from "./loop/turn.ts";
import type { Stream, Wire } from "./loop/round.ts";
import type { ToolExecutor } from "./tools/types.ts";

export interface LoopDeps {
	bus: SessionBus;
	gate: PermissionGate;
	tools: ToolExecutor;
	stream: Stream;
	wire: () => Wire;
	maxRounds?: number;
}

export interface PromptArgs {
	session: string;
	text: string;
	worktree: string;
	items: Item[];
	attachments?: Attachment[];
}

export class AgentLoop {
	readonly #active = new Map<string, AbortController>();
	#generation = 0;

	constructor(private readonly deps: LoopDeps) {}

	running(session: string): boolean {
		return this.#active.has(session);
	}

	prompt(args: PromptArgs): void {
		const { bus } = this.deps;
		if (this.#active.has(args.session)) {
			bus.emit(args.session, { type: "note", text: "a turn is already running" });
			return;
		}
		const controller = new AbortController();
		const generation = ++this.#generation;
		this.#active.set(args.session, controller);
		bus.emit(args.session, { type: "status", turn: "running" });
		const turn: TurnDeps = {
			session: args.session,
			worktree: args.worktree,
			text: args.text,
			items: args.items,
			attachments: args.attachments,
			wire: this.deps.wire,
			stream: this.deps.stream,
			tools: this.deps.tools,
			gate: this.deps.gate,
			bus,
			signal: controller.signal,
			maxRounds: this.deps.maxRounds,
			finish: (cancelled) => {
				if (generation !== this.#generation) return;
				if (this.#active.get(args.session) === controller) {
					this.#active.delete(args.session);
				}
				bus.emit(args.session, { type: "status", turn: "idle" });
				if (cancelled) bus.emit(args.session, { type: "note", text: "turn cancelled" });
			},
		};
		void runTurn(turn).catch((error: unknown) => {
			const text = error instanceof Error ? error.message : String(error);
			bus.emit(args.session, { type: "note", text: `turn failed: ${text}` });
			turn.finish(true);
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
		this.deps.gate.forget(session);
	}
}
