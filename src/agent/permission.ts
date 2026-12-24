/**
 * The approval gate. A call that needs a person parks here until `permission.answer` arrives; the
 * loop awaits that promise, so a turn blocks without polling and without reshaping when Wave 2 adds
 * the real tool registry.
 */
import type { Decision, PermissionRequest } from "../protocol.ts";
import type { EventInput } from "./loop/events.ts";

export interface ApprovalSink {
	emit(session: string, input: EventInput): unknown;
}

interface Pending {
	session: string;
	request: PermissionRequest;
	resolve: (decision: Decision) => void;
}

export class PermissionGate {
	readonly #pending = new Map<string, Pending>();
	readonly #allowed = new Map<string, Set<string>>();

	constructor(private readonly sink: ApprovalSink) {}

	/** "session" is per tool name, bounded to one session, never a global allow. */
	allowed(session: string, tool: string): boolean {
		return this.#allowed.get(session)?.has(tool) ?? false;
	}

	ask(session: string, request: PermissionRequest): Promise<Decision> {
		if (this.allowed(session, request.tool)) return Promise.resolve("once");
		if (this.#pending.has(request.id)) {
			return Promise.reject(new Error(`permission ${request.id} is already pending`));
		}
		return new Promise<Decision>((resolve) => {
			this.#pending.set(request.id, { session, request, resolve });
			this.sink.emit(session, { type: "permission", request });
		});
	}

	answer(id: string, decision: Decision): boolean {
		const pending = this.#pending.get(id);
		if (!pending) return false;
		this.#pending.delete(id);
		if (decision === "session") {
			const set = this.#allowed.get(pending.session) ?? new Set<string>();
			set.add(pending.request.tool);
			this.#allowed.set(pending.session, set);
		}
		this.sink.emit(pending.session, {
			type: "permission-resolved",
			id,
			decision,
		});
		pending.resolve(decision);
		return true;
	}

	/** A cancel never leaves a card waiting for a person who is no longer in that turn. */
	cancel(session: string): void {
		for (const [id, pending] of [...this.#pending]) {
			if (pending.session !== session) continue;
			this.#pending.delete(id);
			this.sink.emit(session, { type: "permission-resolved", id, decision: "reject" });
			pending.resolve("reject");
		}
	}

	forget(session: string): void {
		this.#allowed.delete(session);
		this.cancel(session);
	}
}
