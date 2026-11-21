// Replay tests. The measured journal `20261121-192315-1.jsonl` is rebuilt here
// event for event: its reasoning delta carried `${round}-r`, which the old replay
// turned into a second ASSISTANT card beside the persisted reasoning item.

import { expect, test } from "bun:test";
import type { AgentEvent, Item } from "../protocol.ts";
import { replay } from "./replay.ts";

const REASONING = "The user asks…";
const ANSWER = "A worktree is a linked checkout…";

let seq = 0;
function event(
  type: AgentEvent["type"],
  extra: Record<string, unknown> = {},
): AgentEvent {
  seq += 1;
  return { seq, at: 1000 + seq, type, ...extra } as AgentEvent;
}

function tool(id: string, status: "running" | "failed"): Item {
  return { kind: "tool", id, name: "skill", status, output: "" };
}

function textOf(item: Item): string {
  return "text" in item ? item.text : "";
}

/** The journal, in its recorded order, with the exact text the brief quotes. */
function measuredJournal(): AgentEvent[] {
  seq = 0;
  return [
    event("status", { turn: "running" }),
    event("item", { item: { kind: "user", text: "Show the worktree" } }),
    event("delta", { id: "round-1-r", text: REASONING }),
    event("item", { item: { kind: "reasoning", text: REASONING } }),
    event("item", { item: tool("skill-1", "running") }),
    event("item", { item: tool("skill-2", "failed") }),
    event("delta", { id: "round-2", text: ANSWER }),
    event("item", { item: { kind: "assistant", text: ANSWER } }),
    event("status", { turn: "idle" }),
  ];
}

test("measured journal replays user, reasoning, tool, tool, assistant", () => {
  const items = replay(measuredJournal());

  expect(items.map((item) => item.kind)).toEqual([
    "user",
    "reasoning",
    "tool",
    "tool",
    "assistant",
  ]);
  // No reasoning text in an assistant card.
  expect(
    items.filter(
      (item) => item.kind === "assistant" && item.text.includes(REASONING),
    ),
  ).toEqual([]);
  const texts = items.map(textOf);
  expect(texts.filter((text) => text === REASONING)).toHaveLength(1);
  expect(texts.filter((text) => text === ANSWER)).toHaveLength(1);
});

test("an unconsumed -r delta replays as reasoning, never assistant", () => {
  const items = replay([
    event("status", { turn: "running" }),
    event("delta", { id: "round-1-r", text: REASONING }),
    event("status", { turn: "idle" }),
  ]);
  expect(items).toEqual([{ kind: "reasoning", text: REASONING }]);
});

test("an unconsumed plain delta still replays as assistant", () => {
  const items = replay([event("delta", { id: "round-2", text: ANSWER })]);
  expect(items).toEqual([{ kind: "assistant", text: ANSWER }]);
});

test("a persisted item consumes only deltas of its own kind by text", () => {
  // Same text, opposite kinds: a reasoning item cannot swallow an answer draft.
  const answerDraft = replay([
    event("delta", { id: "round-2", text: "shared" }),
    event("item", { item: { kind: "reasoning", text: "shared" } }),
  ]);
  expect(answerDraft).toEqual([
    { kind: "assistant", text: "shared" },
    { kind: "reasoning", text: "shared" },
  ]);

  // Nor can an assistant item swallow a reasoning draft.
  const reasoningDraft = replay([
    event("delta", { id: "round-1-r", text: "shared" }),
    event("item", { item: { kind: "assistant", text: "shared" } }),
  ]);
  expect(reasoningDraft).toEqual([
    { kind: "reasoning", text: "shared" },
    { kind: "assistant", text: "shared" },
  ]);
});

test("a persisted reasoning item consumes its -r delta, not a different-text delta", () => {
  const items = replay([
    event("delta", { id: "round-1-r", text: REASONING }),
    event("item", { item: { kind: "reasoning", text: REASONING } }),
  ]);
  expect(items).toEqual([{ kind: "reasoning", text: REASONING }]);
});
