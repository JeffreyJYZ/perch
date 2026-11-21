/**
 * One pending question per session. The turn awaits the promise, so it blocks without polling;
 * answering or cancelling resolves it and emits the same events a poll reads. The bus is the only
 * sink, so the dock never learns of a question from a side channel.
 */
import type { EventInput } from "./loop/events.ts";

export const ALREADY_WAITING = "ask: a question is already waiting";
export const CANCELLED = "question cancelled";

export interface QuestionRequest {
	text: string;
	options?: string[];
}

export interface QuestionSink {
	emit(session: string, input: EventInput): unknown;
}

interface Pending {
	session: string;
	resolve: (answer: string) => void;
	reject: (error: Error) => void;
}

export class QuestionHub {
	readonly #pending = new Map<string, Pending>();
	#counter = 0;

	constructor(private readonly sink: QuestionSink) {}

	ask(session: string, request: QuestionRequest): Promise<string> {
		for (const pending of this.#pending.values()) {
			if (pending.session === session) return Promise.reject(new Error(ALREADY_WAITING));
		}
		const id = `q-${++this.#counter}`;
		const question = {
			id,
			text: request.text,
			options: request.options ? [...request.options] : [],
		};
		return new Promise<string>((resolve, reject) => {
			this.#pending.set(id, { session, resolve, reject });
			this.sink.emit(session, { type: "question", question });
		});
	}

	answer(id: string, value: string): boolean {
		const pending = this.#pending.get(id);
		if (!pending) return false;
		this.#pending.delete(id);
		this.sink.emit(pending.session, { type: "question-resolved", id, answer: value });
		pending.resolve(value);
		return true;
	}

	/** A cancelled turn rejects its question: no one is left to answer it. */
	cancel(session: string, reason = CANCELLED): void {
		for (const [id, pending] of [...this.#pending]) {
			if (pending.session !== session) continue;
			this.#pending.delete(id);
			this.sink.emit(session, { type: "question-resolved", id, answer: reason });
			pending.reject(new Error(CANCELLED));
		}
	}
}

/** One hub per process: rpc.ts binds the bus; the ask tool and the loop read the same instance. */
let active: QuestionHub | undefined;

export function bindQuestions(hub: QuestionHub): void {
	active = hub;
}

export function currentQuestions(): QuestionHub | undefined {
	return active;
}
