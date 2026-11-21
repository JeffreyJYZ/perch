/**
 * Seven-day digest from the real session logs. No stored index, no estimates: the
 * only numbers here are metas created in the window and events carrying a usable
 * timestamp. A field a journal never wrote stays absent, so the page cannot show
 * a fabricated zero — least of all money.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AgentEvent } from "../protocol.ts";
import { sessionsDir } from "../store/paths.ts";

export const DIGEST_DAYS = 7;

export interface DailyRow {
	/** Local calendar day, `YYYY-MM-DD`. */
	date: string;
	sessions: number;
	userTurns: number;
	assistantTurns: number;
	/** Absent when no usage event in this day stated the field. */
	tokensIn?: number;
	tokensOut?: number;
	cost?: number;
}

export interface DailyDigest {
	ok: true;
	days: DailyRow[];
}

const pad = (n: number): string => String(n).padStart(2, "0");
const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const num = (value: unknown): number | undefined =>
	typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;

function rowsFor(now: Date): Map<string, DailyRow> {
	const end = new Date(now);
	end.setHours(0, 0, 0, 0);
	const rows = new Map<string, DailyRow>();
	for (let back = DIGEST_DAYS - 1; back >= 0; back -= 1) {
		const day = new Date(end);
		day.setDate(day.getDate() - back);
		const key = dayKey(day);
		rows.set(key, { date: key, sessions: 0, userTurns: 0, assistantTurns: 0 });
	}
	return rows;
}

function jsonLines(path: string): unknown[] {
	let raw: string;
	try {
		raw = readFileSync(path, "utf8");
	} catch {
		return []; // a vanished or unreadable log contributes nothing
	}
	const out: unknown[] = [];
	for (const line of raw.split("\n")) {
		if (!line.trim()) continue;
		try {
			out.push(JSON.parse(line));
		} catch {
			// A torn tail is never an event.
		}
	}
	return out;
}

/** The same token reading `session.stats` uses: prompt, else input plus cache read. */
function addUsage(row: DailyRow, usage: unknown): void {
	if (usage === null || typeof usage !== "object") return;
	const value = usage as Record<string, unknown>;
	const prompt = num(value.prompt);
	const input = num(value.input);
	const cache = num(value.cacheRead);
	const inTokens = prompt ?? (input !== undefined && cache !== undefined ? input + cache : input);
	if (inTokens !== undefined) row.tokensIn = (row.tokensIn ?? 0) + inTokens;
	const out = num(value.output);
	if (out !== undefined) row.tokensOut = (row.tokensOut ?? 0) + out;
	// Only an event that stored a finite price contributes money; nothing becomes 0.
	const cost = num(value.cost);
	if (cost !== undefined) row.cost = (row.cost ?? 0) + cost;
}

function addEvent(row: DailyRow, value: unknown): void {
	if (value === null || typeof value !== "object") return;
	const event = value as Record<string, unknown>;
	if (typeof event.at !== "number" || typeof event.type !== "string") return;
	if (event.type === "item") {
		const item = event.item;
		if (item && typeof item === "object" && (item as Record<string, unknown>).kind === "user") {
			row.userTurns += 1;
		} else if (item && typeof item === "object" && (item as Record<string, unknown>).kind === "assistant") {
			row.assistantTurns += 1;
		}
	} else if (event.type === "usage") {
		addUsage(row, event.usage);
	}
}

/** Count metas by creation day; a corrupt meta is skipped like `sessions.list` does. */
function countSessions(rows: Map<string, DailyRow>, dir: string): void {
	let names: string[];
	try {
		names = readdirSync(dir);
	} catch {
		return;
	}
	for (const name of names) {
		if (!name.endsWith(".meta.json")) continue;
		try {
			const meta = JSON.parse(readFileSync(join(dir, name), "utf8")) as Record<string, unknown>;
			if (typeof meta.createdAt !== "number") continue;
			const row = rows.get(dayKey(new Date(meta.createdAt)));
			if (row) row.sessions += 1;
		} catch {
			// A torn meta is not a session.
		}
	}
}

/** Pure over the on-disk logs: injectable clock and dir keep the test offline. */
export function dailyDigest(now: Date = new Date(), dir: string = sessionsDir()): DailyDigest {
	const rows = rowsFor(now);
	countSessions(rows, dir);
	let names: string[];
	try {
		names = readdirSync(dir);
	} catch {
		return { ok: true, days: [...rows.values()] };
	}
	for (const name of names) {
		if (!name.endsWith(".jsonl")) continue;
		for (const value of jsonLines(join(dir, name))) {
			if (value === null || typeof value !== "object") continue;
			const event = value as Record<string, unknown>;
			if (typeof event.at !== "number") continue;
			const row = rows.get(dayKey(new Date(event.at)));
			if (row) addEvent(row, value);
		}
	}
	return { ok: true, days: [...rows.values()] };
}

/** The page command takes no arguments: the window is always the last seven days. */
export function statsDailyCommand(): DailyDigest {
	return dailyDigest();
}
