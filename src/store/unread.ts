// Per-session seen cursor. One small JSON beside the logs maps a session id to
// the last seq the person has seen; an event with a higher seq is unread.
//
// On-disk shape (dataDir/unread.json), a flat id → integer map:
//   { "20260101-120000-1": 7, "20260101-130000-1": 0 }
// Only non-negative safe integers count. A missing or corrupt file means
// "nothing seen", so an existing session lights up rather than being lost.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileExists, getDataDir, writeJsonAtomic } from "./paths.ts";
import { listMetaFiles, readEvents } from "./session-files.ts";

const FILE = "unread.json";
export const unreadPath = (): string => join(getDataDir(), FILE);

type Seen = Record<string, number>;

/** Read the cursor map; a corrupt file reads as empty, never a thrown boot error. */
export function readAll(): Seen {
	if (!fileExists(unreadPath())) return {};
	try {
		const raw: unknown = JSON.parse(readFileSync(unreadPath(), "utf8"));
		if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return {};
		const out: Seen = {};
		for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
			if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) out[id] = value;
		}
		return out;
	} catch {
		return {};
	}
}

export function lastSeen(id: string): number {
	return readAll()[id] ?? 0;
}

/** Monotonic: a stale cursor can never move the seen position backwards. */
export function markSeen(id: string, seq: number): number {
	if (!id) return 0;
	const value = Number.isSafeInteger(seq) && seq > 0 ? seq : 0;
	const seen = readAll();
	const next = Math.max(seen[id] ?? 0, value);
	if (next === (seen[id] ?? 0)) return next;
	seen[id] = next;
	writeJsonAtomic(unreadPath(), seen);
	return next;
}

/** Newest seq in a session's log; 0 when the log is empty or absent. */
export function tail(id: string): number {
	const { events } = readEvents(id);
	return events.reduce((max, event) => Math.max(max, event.seq), 0);
}

/** Opening a session: mark it seen at the log's current tail. */
export function markSeenTail(id: string): number {
	return markSeen(id, tail(id));
}

/**
 * Unread = number of distinct events whose seq is greater than lastSeen.
 * Events, not turns: five events in one turn count five. A note (including a
 * "turn cancelled" note) has one seq, so it is counted once, never twice.
 */
export function count(id: string): number {
	const seen = lastSeen(id);
	const { events } = readEvents(id);
	const seqs = new Set<number>();
	for (const event of events) if (event.seq > seen) seqs.add(event.seq);
	return seqs.size;
}

/** Counts for every session with a meta file, keyed by id. */
export function all(): Record<string, number> {
	const out: Record<string, number> = {};
	for (const name of listMetaFiles()) {
		const id = name.slice(0, -".meta.json".length);
		if (id) out[id] = count(id);
	}
	return out;
}

export function forget(id: string): void {
	const seen = readAll();
	if (!(id in seen)) return;
	delete seen[id];
	writeJsonAtomic(unreadPath(), seen);
}
