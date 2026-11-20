import { expect, test } from "bun:test";
import type { Item } from "../../protocol.ts";
import {
	CHARS_PER_TOKEN,
	compactItems,
	compactMessages,
	compactSession,
	estimateTokens,
	forceCompact,
	takeForcedCompact,
	TAIL,
} from "./compact.ts";

const chat = (count: number): unknown[] =>
	Array.from({ length: count }, (_, index) => ({
		role: index % 2 === 0 ? "user" : "assistant",
		content: `message ${index}: ${"x".repeat(200)}`,
	}));

test("the estimate is the stated four characters per token, JSON included", () => {
	expect(CHARS_PER_TOKEN).toBe(4);
	expect(estimateTokens([])).toBe(0);
	const one = [{ role: "user", content: "abcd" }];
	expect(estimateTokens(one)).toBe(Math.ceil(JSON.stringify(one[0]).length / 4));
});

test("a conversation over the window folds once: smaller request, tail verbatim", () => {
	const messages = chat(40);
	const result = compactMessages(messages, { contextWindow: 500 });
	expect(result.happened).toBe(true);
	expect(result.messages.length).toBeLessThan(messages.length);
	expect(result.after).toBeLessThan(result.before);
	expect(result.messages.slice(-TAIL)).toEqual(messages.slice(-TAIL));
	expect(result.messages[0]).toMatchObject({ role: "system" });
	expect(result.note).toContain("summary:");
	expect(result.note).toContain(`Folded ${result.folded}`);
	expect(result.note).toContain(`Recent ${result.kept}`);
	expect(result.folded + result.kept).toBe(messages.length);
	console.log(
		`  compact  folded 40 messages -> ${result.messages.length} (${result.before} -> ${result.after} tokens); tail ${result.kept} verbatim`,
	);
});

test("a short conversation inside the window is untouched", () => {
	const messages = chat(4);
	const result = compactMessages(messages, { contextWindow: 100_000 });
	expect(result.happened).toBe(false);
	expect(result.messages).toEqual(messages);
	expect(result.folded).toBe(0);
	expect(result.note).toBe("");
});

test("a forced compact on a short conversation still answers in words", () => {
	const result = compactMessages(chat(3), { force: true });
	expect(result.happened).toBe(true);
	expect(result.text.length).toBeGreaterThan(40);
	expect(result.note.startsWith("summary:")).toBe(true);
	expect(result.messages[0]).toMatchObject({ role: "system" });
});

test("a tail that would start on a tool reply folds that reply too", () => {
	const messages: unknown[] = [
		...chat(8),
		{ role: "assistant", tool_calls: [{ id: "c1" }] },
		{ role: "tool", tool_call_id: "c1", content: "ok" },
	];
	const result = compactMessages(messages, { contextWindow: 1, tail: 2 });
	expect((result.messages[1] as { role: string }).role).not.toBe("tool");
	expect(result.messages.slice(1)).toEqual(messages.slice(messages.length - result.kept));
});

test("compactItems folds real transcript items and drops note items", () => {
	const items: Item[] = [
		{ kind: "note", text: "old note" },
		{ kind: "user", text: "hello world" },
		{ kind: "assistant", text: "old answer" },
	];
	const result = compactItems(items, { force: true, tail: 1 });
	expect(result.folded).toBe(1); // the note is not a wire message
	expect(result.kept).toBe(1);
	expect(result.messages.at(-1)).toEqual({ role: "assistant", content: "old answer" });
	expect(result.text).not.toContain("old note");
});

test("compactSession notes, arms one forced fold, and returns the summary sentence", () => {
	const noted: Array<{ id: string; text: string }> = [];
	const items: Item[] = [
		{ kind: "user", text: "keep this" },
		{ kind: "assistant", text: "and this" },
	];
	const reply = compactSession("s", {
		open: () => ({ items }),
		note: (id, text) => noted.push({ id, text }),
	});
	expect(reply.ok).toBe(true);
	expect(reply.text).toContain("Folded");
	expect(noted).toHaveLength(1);
	expect(noted[0].id).toBe("s");
	expect(noted[0].text.startsWith("summary:")).toBe(true);
	expect(takeForcedCompact("s")).toBe(true);
	expect(takeForcedCompact("s")).toBe(false);
	forceCompact("s");
	expect(takeForcedCompact("s")).toBe(true);
});
