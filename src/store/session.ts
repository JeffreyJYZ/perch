// Append-only JSONL sessions. `append` is the only writer and assigns seq per
// session; every other export reads. Signatures are fixed by the wave-1 split.

import { rmSync } from "node:fs";
import type { AgentEvent, Item, Poll, SessionMeta } from "../protocol.ts";
import { sessionLogPath, sessionMetaPath } from "./paths.ts";
import { replay } from "./replay.ts";
import {
	appendLine,
	ensureLog,
	listMetaFiles,
	readEvents,
	readMeta,
	readMetaAt,
	writeMeta,
} from "./session-files.ts";

const seqCache = new Map<string, number>();

function oneLine(value: string): string {
	return value.replace(/\s+/g, " ").trim().slice(0, 120);
}

function stamp(): string {
	const now = new Date();
	const part = (n: number) => String(n).padStart(2, "0");
	return (
		`${now.getFullYear()}${part(now.getMonth() + 1)}${part(now.getDate())}` +
		`-${part(now.getHours())}${part(now.getMinutes())}${part(now.getSeconds())}`
	);
}

function newId(): string {
	const base = stamp();
	let n = 1;
	while (listMetaFiles().includes(`${base}-${n}.meta.json`)) n += 1;
	return `${base}-${n}`;
}

/** Keyed by log path, not bare id: two data dirs can mint the same timestamp id. */
function seqKey(id: string): string {
	return sessionLogPath(id);
}

function nextSeq(id: string): number {
	const key = seqKey(id);
	let seq = seqCache.get(key);
	if (seq === undefined) {
		const { events } = readEvents(id);
		seq = events.reduce((max, event) => Math.max(max, event.seq), 0);
	}
	seq += 1;
	seqCache.set(key, seq);
	return seq;
}

/** Newest first; a corrupt meta file is skipped. */
export function list(): SessionMeta[] {
	const metas = listMetaFiles()
		.map((name) => readMetaAt(name))
		.filter((meta): meta is SessionMeta => meta !== undefined);
	return metas.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

export function create(worktree: string, title: string): SessionMeta {
	const id = newId();
	const now = Date.now();
	const meta: SessionMeta = {
		id,
		title: oneLine(title) || "New session",
		worktree,
		model: "",
		createdAt: now,
		updatedAt: now,
	};
	writeMeta(meta);
	ensureLog(id);
	return meta;
}

/** Replay the log into transcript items; a torn line becomes a trailing note. */
export function open(id: string): { meta: SessionMeta; items: Item[] } {
	const meta = readMeta(id);
	const { events, torn } = readEvents(id);
	const items = replay(events);
	if (torn > 0) {
		items.push({
			kind: "note",
			text: `${torn} incomplete line${torn === 1 ? "" : "s"} skipped while reading the session log`,
		});
	}
	return { meta, items };
}

/** The only writer: assign seq, write one whole line, bump updatedAt. */
export function append(id: string, event: AgentEvent): void {
	readMeta(id); // refuses an unknown session before writing
	ensureLog(id);
	const record: AgentEvent = {
		...event,
		seq: nextSeq(id),
		at: event.at || Date.now(),
	};
	appendLine(id, record);
	const meta = readMeta(id);
	meta.updatedAt = Date.now();
	writeMeta(meta);
}

/** Events after the page's cursor, plus the cursor to ask with next time. */
export function since(id: string, cursor: number): Poll {
	const { events } = readEvents(id);
	const selected = events.filter((event) => event.seq > cursor);
	const last = events.length > 0 ? events[events.length - 1].seq : cursor;
	return { cursor: Math.max(cursor, last), events: selected };
}

export function rename(id: string, title: string): SessionMeta {
	const meta = readMeta(id);
	meta.title = oneLine(title) || meta.title;
	meta.updatedAt = Date.now();
	writeMeta(meta);
	return meta;
}

export function remove(id: string): void {
	rmSync(sessionLogPath(id), { force: true });
	rmSync(sessionMetaPath(id), { force: true });
	seqCache.delete(seqKey(id));
}
