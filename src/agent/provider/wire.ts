// Wire shapes and the decoder for one OpenAI-compatible streaming reply.
// Everything here treats the provider payload as unknown and narrows immediately.

import type { ModelVariant } from "../../protocol.ts";

export interface Wire {
	baseUrl: string;
	apiKey: string;
	model: string;
	/** Reasoning effort; absent means the request body carries no `reasoning` field. */
	variant?: ModelVariant;
}

export interface Call {
	id: string;
	name: string;
	args: string;
}

/** What `streamChat` yields. Kept structurally identical to the published signature. */
export type StreamChunk =
	| { type: "text" | "reasoning"; text: string }
	| { type: "tool_calls"; calls: Call[] }
	| { type: "done"; usage?: unknown };

/** Accumulator for one tool call, keyed by the delta's `index`. */
export interface Acc {
	id: string;
	name: string;
	args: string;
}

export interface Decoded {
	chunks: StreamChunk[];
	/** The `[DONE]` sentinel arrived. */
	done: boolean;
	/** A choice reported a finish_reason, so accumulated calls are complete. */
	finish: boolean;
	usage?: unknown;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

/** Decode one `data:` payload into chunks, folding tool-call fragments into `calls`. */
export function decodeEvent(data: string, calls: Map<number, Acc>): Decoded {
	const out: Decoded = { chunks: [], done: false, finish: false };
	if (data.trim() === "[DONE]") {
		out.done = true;
		return out;
	}
	let json: unknown;
	try {
		json = JSON.parse(data);
	} catch {
		return out;
	}
	if (!isObj(json)) return out;

	const choices = Array.isArray(json.choices) ? json.choices : [];
	for (const raw of choices) {
		if (!isObj(raw)) continue;
		const delta = isObj(raw.delta) ? raw.delta : {};
		const thinking = str(delta.reasoning) ?? str(delta.reasoning_content);
		if (thinking) out.chunks.push({ type: "reasoning", text: thinking });
		const content = str(delta.content);
		if (content) out.chunks.push({ type: "text", text: content });

		if (Array.isArray(delta.tool_calls)) {
			for (const rawCall of delta.tool_calls) {
				if (!isObj(rawCall)) continue;
				const index = typeof rawCall.index === "number" ? rawCall.index : 0;
				const fn = isObj(rawCall.function) ? rawCall.function : {};
				const acc = calls.get(index) ?? { id: "", name: "", args: "" };
				const id = str(rawCall.id);
				const name = str(fn.name);
				const args = str(fn.arguments);
				if (id) acc.id = id;
				if (name) acc.name = name;
				if (args) acc.args += args;
				calls.set(index, acc);
			}
		}
		if (raw.finish_reason != null) out.finish = true;
	}
	if (json.usage !== undefined && json.usage !== null) out.usage = json.usage;
	return out;
}

/** Emit accumulated calls once, in index order, then clear the accumulator. */
export function flushCalls(calls: Map<number, Acc>, chunks: StreamChunk[]): void {
	if (!calls.size) return;
	const list: Call[] = [];
	for (const [, acc] of [...calls.entries()].sort((a, b) => a[0] - b[0])) {
		if (acc.id || acc.name || acc.args) list.push({ id: acc.id, name: acc.name, args: acc.args });
	}
	calls.clear();
	if (list.length) chunks.push({ type: "tool_calls", calls: list });
}
