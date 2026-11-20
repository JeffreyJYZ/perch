/** One request and its stream. The loop owns rounds; this module only reads the stream. */
import type { ToolCall } from "../tools/types.ts";
import type { SessionBus } from "./events.ts";

export interface Wire {
	baseUrl: string;
	apiKey: string;
	model: string;
}

export type StreamChunk =
	| { type: "text" | "reasoning"; text: string }
	| { type: "tool_calls"; calls: ToolCall[] }
	| { type: "done"; usage?: unknown };

export type Stream = (
	wire: Wire,
	messages: unknown[],
	tools: unknown[],
	signal: AbortSignal,
) => AsyncGenerator<StreamChunk>;

export interface RoundDeps {
	wire: Wire;
	messages: unknown[];
	tools: unknown[];
	stream: Stream;
	signal: AbortSignal;
	bus: SessionBus;
	session: string;
	id: string;
}

export interface RoundResult {
	text: string;
	calls: ToolCall[];
}

/** Deltas go out as they arrive; tool calls come back whole from the provider's own accumulator. */
export async function round(deps: RoundDeps): Promise<RoundResult> {
	let text = "";
	let reasoning = "";
	let calls: ToolCall[] = [];
	const stream = deps.stream(deps.wire, deps.messages, deps.tools, deps.signal);
	for await (const chunk of stream) {
		if (deps.signal.aborted) break;
		if (chunk.type === "text") {
			text += chunk.text;
			deps.bus.emit(deps.session, { type: "delta", id: deps.id, text: chunk.text });
		} else if (chunk.type === "reasoning") {
			reasoning += chunk.text;
			deps.bus.emit(deps.session, {
				type: "delta",
				id: `${deps.id}-r`,
				text: chunk.text,
			});
		} else if (chunk.type === "tool_calls") {
			calls = chunk.calls;
		}
	}
	if (reasoning) {
		deps.bus.emit(deps.session, { type: "item", item: { kind: "reasoning", text: reasoning } });
	}
	if (text) {
		deps.bus.emit(deps.session, { type: "item", item: { kind: "assistant", text } });
	}
	return { text, calls };
}
