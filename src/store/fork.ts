// Fork a session at one message. The new log is a byte-for-byte copy of the
// source's raw lines up to that message; the source file is only ever read.

import { readFileSync, writeFileSync } from "node:fs";
import type { AgentEvent, Item, SessionMeta, UsageReport } from "../protocol.ts";
import { sessionLogPath } from "./paths.ts";
import { readEvents, readMeta, writeMeta } from "./session-files.ts";
import { create } from "./session.ts";
import { replay } from "./replay.ts";

export type ForkResult = { ok: true; id: string } | { ok: false; reason: string };

/** A message is an item event of a conversational kind; notes and tools are not cut points. */
function isMessage(event: AgentEvent): boolean {
	return (
		event.type === "item" && (event.item.kind === "user" || event.item.kind === "assistant")
	);
}

/**
 * The same shape as `sessions.open`, with each item event's `seq` attached to the
 * item. The page needs that number to ask for a fork at exactly that message.
 */
export function openWithSeq(id: string): { meta: SessionMeta; items: Item[]; usage?: UsageReport } {
	const { events, torn } = readEvents(id);
	// The stored usage is the one the transcript reads; carry it once so the inspector
	// never parses the log a second time or invents a live figure before the first turn.
	let usage: UsageReport | undefined;
	for (const event of events) if (event.type === "usage") usage = event.usage;
	const tagged = events.map((event) =>
		event.type === "item" ? { ...event, item: { ...event.item, seq: event.seq } } : event,
	);
	const items = replay(tagged);
	if (torn > 0) {
		items.push({
			kind: "note",
			text: `${torn} incomplete line${torn === 1 ? "" : "s"} skipped while reading the session log`,
		});
	}
	return { meta: readMeta(id), items, ...(usage ? { usage } : {}) };
}

/**
 * Write a new session holding the source's events up to and including the
 * message at `seq`. No write touches the source, so its log stays byte-identical.
 */
export function forkSession(
	id: string,
	seq: unknown,
	running: (sessionId: string) => boolean = () => false,
): ForkResult {
	if (!id) return { ok: false, reason: "session.fork needs a session id" };
	if (running(id)) return { ok: false, reason: "a turn is running" };
	const source = readMeta(id);
	const log = sessionLogPath(id);
	const raw = readFileSync(log, "utf8").split("\n");
	const parsed = raw.map((line) => {
		try {
			return { line, event: JSON.parse(line) as AgentEvent };
		} catch {
			return { line, event: null };
		}
	});
	const cut = parsed.find(
		(entry) =>
			entry.event !== null &&
			entry.event.seq === seq &&
			Number.isFinite(entry.event.seq) &&
			isMessage(entry.event),
	);
	if (!cut) return { ok: false, reason: `no message at ${String(seq)}` };

	const fork = create(source.worktree, `${source.title} (fork)`);
	fork.model = source.model;
	writeMeta(fork);
	const kept = parsed
		.filter((entry) => entry.event !== null && entry.event.seq <= (cut.event as AgentEvent).seq)
		.map((entry) => entry.line);
	writeFileSync(sessionLogPath(fork.id), `${kept.join("\n")}\n`, "utf8");
	return { ok: true, id: fork.id };
}
