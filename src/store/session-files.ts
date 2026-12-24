// Low-level JSONL + metadata IO for sessions. The log is append-only: one
// complete AgentEvent per line. A torn last line is skipped on read and counted.

import {
	appendFileSync,
	closeSync,
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	readdirSync,
	readSync,
	statSync,
	writeFileSync,
} from "node:fs";
import type { AgentEvent, SessionMeta } from "../protocol.ts";
import { fileExists, sessionLogPath, sessionMetaPath, sessionsDir, writeJsonAtomic } from "./paths.ts";

// `usage` rides in the log too: the inspector reads meter values from a restored session.
const EVENT_TYPES = new Set([
	"item",
	"delta",
	"status",
	"permission",
	"permission-resolved",
	"note",
	"usage",
]);

function isEvent(value: unknown): value is AgentEvent {
	if (value === null || typeof value !== "object") return false;
	const event = value as Record<string, unknown>;
	return (
		typeof event.seq === "number" &&
		typeof event.at === "number" &&
		typeof event.type === "string" &&
		EVENT_TYPES.has(event.type)
	);
}

/** Read and replay-safe: malformed lines (a torn tail) are skipped and counted. */
export function readEvents(id: string): { events: AgentEvent[]; torn: number } {
	const path = sessionLogPath(id);
	if (!fileExists(path)) return { events: [], torn: 0 };
	const events: AgentEvent[] = [];
	let torn = 0;
	for (const line of readFileSync(path, "utf8").split("\n")) {
		if (line.trim().length === 0) continue;
		try {
			const value: unknown = JSON.parse(line);
			if (isEvent(value)) events.push(value);
			else torn += 1;
		} catch {
			torn += 1;
		}
	}
	events.sort((a, b) => a.seq - b.seq);
	return { events, torn };
}

export function readMeta(id: string): SessionMeta {
	const path = sessionMetaPath(id);
	if (!fileExists(path)) throw new Error(`session "${id}" not found`);
	return JSON.parse(readFileSync(path, "utf8")) as SessionMeta;
}

export function writeMeta(meta: SessionMeta): void {
	writeJsonAtomic(sessionMetaPath(meta.id), meta);
}

export function ensureLog(id: string): void {
	mkdirSync(sessionsDir(), { recursive: true });
	const path = sessionLogPath(id);
	if (!existsSync(path)) writeFileSync(path, "", "utf8");
}

/** A crash can leave a partial last line with no newline; terminate it so the
 * next whole event never glues onto the fragment (which is skipped on read). */
function endsWithNewline(path: string): boolean {
	const size = statSync(path).size;
	if (size === 0) return true;
	const fd = openSync(path, "r");
	try {
		const byte = Buffer.alloc(1);
		readSync(fd, byte, 0, 1, size - 1);
		return byte[0] === 10;
	} finally {
		closeSync(fd);
	}
}

export function appendLine(id: string, event: AgentEvent): void {
	const path = sessionLogPath(id);
	const prefix = endsWithNewline(path) ? "" : "\n";
	appendFileSync(path, `${prefix}${JSON.stringify(event)}\n`, "utf8");
}

export function listMetaFiles(): string[] {
	const dir = sessionsDir();
	if (!fileExists(dir)) return [];
	return readdirSync(dir).filter((name) => name.endsWith(".meta.json"));
}

export function readMetaAt(name: string): SessionMeta | undefined {
	try {
		return JSON.parse(readFileSync(`${sessionsDir()}/${name}`, "utf8")) as SessionMeta;
	} catch {
		return undefined; // a corrupt meta is skipped, never a crash
	}
}
