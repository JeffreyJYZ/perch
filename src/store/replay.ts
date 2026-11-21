// Rebuild the stable transcript from the event log. `delta` events are live
// streaming only: they become an item of their own kind when no final `item`
// event superseded them. `item` and `note` events are the durable transcript lines.
// Delta ids carry `${round}-r` for reasoning and a plain id for the answer; route
// by id exactly as the live page fold does, never by content.

import type { AgentEvent, Item } from "../protocol.ts";

type DeltaKind = "assistant" | "reasoning";
type Slot = { item: Item } | { deltaId: string; kind: DeltaKind };

function deltaKind(id: string): DeltaKind {
  return id.endsWith("-r") ? "reasoning" : "assistant";
}

export function replay(events: AgentEvent[]): Item[] {
  const slots: Slot[] = [];
  const deltaText = new Map<string, string>();
  const consumed = new Set<string>();

  for (const event of events) {
    if (event.type === "item") {
      const item = event.item;
      if (item.kind === "assistant" || item.kind === "reasoning") {
        // A persisted item is the truth for its own kind: consume the draft
        // with the same text, so no answer or reasoning draft survives beside it.
        for (const [id, text] of deltaText) {
          if (deltaKind(id) === item.kind && text.trim() === item.text.trim())
            consumed.add(id);
        }
      }
      slots.push({ item });
    } else if (event.type === "note") {
      slots.push({ item: { kind: "note", text: event.text } });
    } else if (event.type === "delta") {
      if (
        !slots.some((slot) => "deltaId" in slot && slot.deltaId === event.id)
      ) {
        slots.push({ deltaId: event.id, kind: deltaKind(event.id) });
      }
      deltaText.set(event.id, (deltaText.get(event.id) ?? "") + event.text);
    }
    // status / permission / permission-resolved are transient, not transcript.
  }

  const items: Item[] = [];
  for (const slot of slots) {
    if ("item" in slot) {
      items.push(slot.item);
    } else if (!consumed.has(slot.deltaId)) {
      const text = (deltaText.get(slot.deltaId) ?? "").trim();
      if (text.length > 0) items.push({ kind: slot.kind, text });
    }
  }
  return items;
}
