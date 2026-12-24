/** Turning recorded items into the wire's message list, and the tool replies back into it. */
import { promptContent, type Attachment, type Item } from "../../protocol.ts";
import type { ToolCall } from "../tools/types.ts";

/** One user message: a plain string without attachments, content parts with them. */
export function userMessage(text: string, attachments: readonly Attachment[]): unknown {
	return { role: "user", content: promptContent(text, attachments) };
}

/** `unknown[]` is deliberate: the wire's message shape belongs to the provider module. */
export function itemsToMessages(items: Item[]): unknown[] {
	const messages: unknown[] = [];
	for (const item of items) {
		if (item.kind === "user") {
			messages.push({ role: "user", content: item.text });
		} else if (item.kind === "assistant") {
			messages.push({ role: "assistant", content: item.text });
		} else if (item.kind === "reasoning") {
			// Keep thinking out of the answer text, but preserve it for providers that require
			// `reasoning_content` on every earlier assistant message.
			messages.push({ role: "assistant", content: "", reasoning_content: item.text });
		}
	}
	return messages;
}

export function assistantWithTools(text: string, calls: ToolCall[]): unknown {
	return {
		role: "assistant",
		content: text,
		tool_calls: calls.map((call) => ({
			id: call.id,
			type: "function",
			function: { name: call.name, arguments: call.args || "{}" },
		})),
	};
}

export function toolResult(id: string, output: string): unknown {
	return { role: "tool", tool_call_id: id, content: output };
}

export const STEP_LIMIT =
	"The step limit was reached. Answer now with a short report of what was done and what remains.";
