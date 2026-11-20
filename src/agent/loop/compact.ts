/**
 * Context compaction. The estimate is deliberately coarse — four characters per token, counted
 * over the whole wire message including role and punctuation — and says so. When a conversation
 * outgrows the model's window, the oldest exchanges become one summary message while the recent
 * tail is kept byte for byte. The transcript gets a note naming both counts.
 */
import type { Item } from "../../protocol.ts";
import { itemsToMessages } from "./messages.ts";

/** Honest approximation, not a tokenizer: four characters per token. */
export const CHARS_PER_TOKEN = 4;
/** Recent wire messages left untouched when a fold happens. */
export const TAIL = 6;

export interface CompactOptions {
	/** The model's stated context window in tokens. Absent means no automatic fold. */
	contextWindow?: number;
	/** `/compact`: fold even when the estimate is inside the window. */
	force?: boolean;
	/** How many recent messages stay verbatim. Defaults to TAIL. */
	tail?: number;
}

export interface CompactResult {
	messages: unknown[];
	/** True when a summary message was inserted. */
	happened: boolean;
	folded: number;
	kept: number;
	before: number;
	after: number;
	/** The summary text: used as the folded message, the note, and the command reply. */
	text: string;
	/** Transcript note naming what was folded and what was kept. */
	note: string;
}

const textOf = (message: unknown): string => {
	if (typeof message !== "object" || message === null) return String(message ?? "");
	const value = message as { content?: unknown; reasoning_content?: unknown };
	const out: string[] = [];
	for (const part of [value.content, value.reasoning_content]) {
		if (typeof part === "string") out.push(part);
		else if (Array.isArray(part)) {
			for (const piece of part) {
				if (piece && typeof piece === "object") {
					const text = (piece as { text?: unknown }).text;
					if (typeof text === "string") out.push(text);
				}
			}
		}
	}
	return out.join(" ");
};

/** ceil(chars / 4) across every wire message; JSON punctuation is counted too. */
export function estimateTokens(messages: readonly unknown[]): number {
	let chars = 0;
	for (const message of messages) {
		try {
			chars += JSON.stringify(message).length;
		} catch {
			chars += textOf(message).length;
		}
	}
	return Math.ceil(chars / CHARS_PER_TOKEN);
}

const roleOf = (message: unknown): string =>
	message && typeof message === "object" ? String((message as { role?: unknown }).role ?? "") : "";

const noFold = (messages: readonly unknown[], before: number): CompactResult => ({
	messages: [...messages],
	happened: false,
	folded: 0,
	kept: messages.length,
	before,
	after: before,
	text: "",
	note: "",
});

export function compactMessages(
	messages: readonly unknown[],
	options: CompactOptions = {},
): CompactResult {
	const before = estimateTokens(messages);
	const window = options.contextWindow;
	const forced = options.force === true;
	const over = typeof window === "number" && window > 0 && before > window;
	if (messages.length === 0 || (!forced && !over)) return noFold(messages, before);

	let kept = Math.max(0, Math.min(options.tail ?? TAIL, messages.length - 1));
	// A tail that starts on a tool reply has lost the assistant call it answers; fold that too.
	while (kept > 0 && roleOf(messages[messages.length - kept]) === "tool") kept -= 1;
	const folded = Math.max(0, messages.length - kept);
	if (folded === 0) return noFold(messages, before);

	const excerpts = messages
		.slice(0, folded)
		.map((message) => textOf(message).replace(/\s+/g, " ").trim().slice(0, 160))
		.filter(Boolean)
		.join(" | ")
		.slice(0, 600);
	const text =
		`Folded ${folded} earlier message${folded === 1 ? "" : "s"} into one summary ` +
		`(about ${before} tokens by the 4-chars/token estimate): ${excerpts || "(no text)"}. ` +
		`Recent ${kept} message${kept === 1 ? "" : "s"} kept verbatim.`;
	const result = [{ role: "system", content: text }, ...messages.slice(messages.length - kept)];
	return {
		messages: result,
		happened: true,
		folded,
		kept,
		before,
		after: estimateTokens(result),
		text,
		note: `summary: ${text}`,
	};
}

/** Compact the transcript items a turn was built from. */
export function compactItems(items: readonly Item[], options: CompactOptions = {}): CompactResult {
	return compactMessages(itemsToMessages([...items]), options);
}

const forced = new Set<string>();

/** Mark a session for a one-shot forced fold on its next request. */
export function forceCompact(session: string): void {
	forced.add(session);
}

export function takeForcedCompact(session: string): boolean {
	if (!forced.has(session)) return false;
	forced.delete(session);
	return true;
}

export interface CompactSessionDeps {
	open: (id: string) => { items: Item[] };
	note: (id: string, text: string) => void;
}

export interface CompactReply {
	ok: true;
	text: string;
}

/** The `compact {id}` behaviour: note what was folded, arm the next turn, answer in words. */
export function compactSession(id: string, deps: CompactSessionDeps): CompactReply {
	const { items } = deps.open(id);
	const result = compactItems(items, { force: true });
	forceCompact(id);
	deps.note(id, result.note || "summary: no conversation to compact yet");
	return { ok: true, text: result.text || "no conversation to compact yet" };
}
