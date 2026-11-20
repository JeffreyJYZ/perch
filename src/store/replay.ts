// Rebuild the stable transcript from the event log. `delta` events are live
// streaming only: they become an assistant item when no final `item` event
// superseded them. `item` and `note` events are the durable transcript lines.

import type { AgentEvent, Item } from "../protocol.ts";

type Slot = { item: Item } | { deltaId: string };

export function replay(events: AgentEvent[]): Item[] {
	const slots: Slot[] = [];
	const deltaText = new Map<string, string>();
	const consumed = new Set<string>();

	for (const event of events) {
		if (event.type === "item") {
			if (event.item.kind === "assistant") {
				for (const [id, text] of deltaText) {
					if (text.trim() === event.item.text.trim()) consumed.add(id);
				}
			}
			slots.push({ item: event.item });
		} else if (event.type === "note") {
			slots.push({ item: { kind: "note", text: event.text } });
		} else if (event.type === "delta") {
			if (!slots.some((slot) => "deltaId" in slot && slot.deltaId === event.id)) {
				slots.push({ deltaId: event.id });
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
			if (text.length > 0) items.push({ kind: "assistant", text });
		}
	}
	return items;
}
