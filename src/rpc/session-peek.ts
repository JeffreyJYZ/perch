// Read-only preview of one session for the rail's hover peek. It reads the same
// append-only log and metadata as the rest of the store, and writes nothing.

import type { Item } from "../protocol.ts";
import { replay } from "../store/replay.ts";
import { readEvents, readMeta } from "../store/session-files.ts";

export interface SessionPeek {
	ok: true;
	title: string;
	worktree: string;
	updatedAt: number;
	last: string;
}

const MAX_LAST = 160;

/** The newest durable assistant item; an unconsumed streaming delta also counts. */
function lastAssistant(items: Item[]): string {
	for (let i = items.length - 1; i >= 0; i--) {
		const item = items[i];
		if (item.kind === "assistant") return item.text.trim().slice(0, MAX_LAST);
	}
	return "";
}

/** One log read, no event, no state change. A missing id is refused by sentence. */
export function sessionPeek(id: string): SessionPeek {
	if (!id) throw new Error("session.peek needs a session id");
	const meta = readMeta(id);
	return {
		ok: true,
		title: meta.title,
		worktree: meta.worktree,
		updatedAt: meta.updatedAt,
		last: lastAssistant(replay(readEvents(id).events)),
	};
}
