/**
 * Durable schedule entries. One JSON file under the data dir, so a reload reads the same entries
 * the tool wrote. The file is the only on-disk shape: `{version:1, entries:[ScheduleEntry]}`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileExists, getDataDir, writeJsonAtomic } from "../../store/paths.ts";
import { MAX_PER_SESSION, REFUSAL } from "./limits.ts";

export interface ScheduleEntry {
	id: string;
	session: string;
	prompt: string;
	dueAt: number;
	createdAt: number;
}

interface Doc {
	version: 1;
	entries: ScheduleEntry[];
}

export type AddAnswer = { ok: true; entry: ScheduleEntry } | { ok: false; reason: string };

export function schedulePath(): string {
	return join(getDataDir(), "schedules.json");
}

function isEntry(value: unknown): value is ScheduleEntry {
	if (typeof value !== "object" || value === null) return false;
	const entry = value as Record<string, unknown>;
	return (
		typeof entry.id === "string" &&
		typeof entry.session === "string" &&
		typeof entry.prompt === "string" &&
		typeof entry.dueAt === "number" &&
		Number.isFinite(entry.dueAt) &&
		typeof entry.createdAt === "number"
	);
}

export class ScheduleStore {
	#read(): Doc {
		if (!fileExists(schedulePath())) return { version: 1, entries: [] };
		try {
			const parsed: unknown = JSON.parse(readFileSync(schedulePath(), "utf8"));
			if (typeof parsed !== "object" || parsed === null) return { version: 1, entries: [] };
			const entries = (parsed as Record<string, unknown>).entries;
			if (!Array.isArray(entries)) return { version: 1, entries: [] };
			return { version: 1, entries: entries.filter(isEntry) };
		} catch {
			// A torn file is an empty schedule, never a crashed app.
			return { version: 1, entries: [] };
		}
	}

	#write(doc: Doc): void {
		writeJsonAtomic(schedulePath(), doc);
	}

	all(): ScheduleEntry[] {
		return this.#read().entries;
	}

	forSession(session: string): ScheduleEntry[] {
		return this.all()
			.filter((entry) => entry.session === session)
			.sort((a, b) => a.dueAt - b.dueAt);
	}

	add(session: string, prompt: string, dueAt: number, now: number): AddAnswer {
		const doc = this.#read();
		const live = doc.entries.filter(
			(entry) => entry.session === session && entry.dueAt > now,
		);
		if (live.length >= MAX_PER_SESSION) return { ok: false, reason: REFUSAL.cap };
		const entry: ScheduleEntry = {
			id: `s-${now}-${crypto.randomUUID().slice(0, 8)}`,
			session,
			prompt,
			dueAt,
			createdAt: now,
		};
		doc.entries.push(entry);
		this.#write(doc);
		return { ok: true, entry };
	}

	/** Remove by id and hand the entry back to the caller. */
	remove(id: string): ScheduleEntry | undefined {
		const doc = this.#read();
		const found = doc.entries.find((entry) => entry.id === id);
		const entries = doc.entries.filter((entry) => entry.id !== id);
		if (entries.length !== doc.entries.length) this.#write({ version: 1, entries });
		return found;
	}
}
