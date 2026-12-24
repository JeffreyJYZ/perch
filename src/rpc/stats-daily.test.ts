/** The digest reads only the journal: torn lines, absent fields and old events never invent data. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dailyDigest, DIGEST_DAYS } from "./stats-daily.ts";

const NOW = new Date(2026, 0, 7, 12, 0, 0);
const at = (day: number, hour = 9): number => new Date(2026, 0, day, hour).getTime();
const iso = (day: number): string => `2026-01-${String(day).padStart(2, "0")}`;

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-digest-"));
});
afterEach(() => {
	rmSync(dir, { recursive: true, force: true });
});

function meta(id: string, createdAt: number, title = "Session"): void {
	writeFileSync(join(dir, `${id}.meta.json`), JSON.stringify({ id, title, createdAt }));
}

function log(id: string, lines: unknown[]): void {
	writeFileSync(
		join(dir, `${id}.jsonl`),
		`${lines.map((line) => JSON.stringify(line)).join("\n")}\n`,
	);
}

test("seven local days end today, oldest first, with a row even when empty", () => {
	const result = dailyDigest(NOW, dir);
	expect(result.ok).toBe(true);
	expect(result.days).toHaveLength(DIGEST_DAYS);
	expect(result.days.map((row) => row.date)).toEqual([1, 2, 3, 4, 5, 6, 7].map(iso));
	expect(result.days[6]).toEqual({
		date: iso(7), sessions: 0, userTurns: 0, assistantTurns: 0,
	});
});

test("sessions are counted by meta creation day, not by an event's later activity", () => {
	meta("today", at(7), "Today");
	meta("older", at(2), "Older");
	meta("way-old", new Date(2025, 11, 20).getTime(), "Way old");
	writeFileSync(join(dir, "broken.meta.json"), "{not json");
	const result = dailyDigest(NOW, dir);
	expect(result.days[6].sessions).toBe(1);
	expect(result.days[1].sessions).toBe(1);
	expect(result.days[5].sessions).toBe(0);
	expect(result.days.reduce((sum, row) => sum + row.sessions, 0)).toBe(2);
});

test("user and assistant turns come from item events on their own day", () => {
	log("s1", [
		{ seq: 1, at: at(7), type: "item", item: { kind: "user", text: "hi" } },
		{ seq: 2, at: at(7, 10), type: "item", item: { kind: "assistant", text: "hello" } },
		{ seq: 3, at: at(7, 11), type: "item", item: { kind: "note", text: "ignored" } },
		{ seq: 4, at: at(6), type: "item", item: { kind: "user", text: "again" } },
		{ seq: 5, at: new Date(2025, 11, 20).getTime(), type: "item", item: { kind: "user", text: "old" } },
	]);
	const result = dailyDigest(NOW, dir);
	expect(result.days[6].userTurns).toBe(1);
	expect(result.days[6].assistantTurns).toBe(1);
	expect(result.days[5].userTurns).toBe(1);
	expect(result.days.reduce((sum, row) => sum + row.userTurns + row.assistantTurns, 0)).toBe(3);
});

test("tokens and cost accumulate only from usage events that carry them", () => {
	log("s1", [
		{ seq: 1, at: at(7), type: "usage", usage: { input: 100, cacheRead: 40, prompt: 140, output: 20, cost: 0.0042 } },
		{ seq: 2, at: at(7, 10), type: "usage", usage: { output: 8 } },
		{ seq: 3, at: at(6), type: "usage", usage: { input: 10, output: 2 } },
	]);
	const result = dailyDigest(NOW, dir);
	expect(result.days[6].tokensIn).toBe(140);
	expect(result.days[6].tokensOut).toBe(28);
	expect(result.days[6].cost).toBeCloseTo(0.0042);
	expect(result.days[5].tokensIn).toBe(10);
	expect(result.days[5].tokensOut).toBe(2);
	// Digest omits a missing field instead of drawing a fabricated zero:
	expect("cost" in result.days[5]).toBe(false);
	expect(result.days[5].cost).toBeUndefined();
});

test("a torn line and a non-usage payload never add fields to a day", () => {
	writeFileSync(
		join(dir, "s1.jsonl"),
		[
			JSON.stringify({ seq: 1, at: at(7), type: "item", item: { kind: "user", text: "hi" } }),
			"{torn",
			JSON.stringify({ seq: 2, at: at(7), type: "note", text: "not a usage event" }),
			"",
		].join("\n"),
	);
	const result = dailyDigest(NOW, dir);
	expect(result.days[6].userTurns).toBe(1);
	expect(result.days[6].tokensIn).toBeUndefined();
	expect(result.days[6].tokensOut).toBeUndefined();
	expect(result.days[6].cost).toBeUndefined();
});
