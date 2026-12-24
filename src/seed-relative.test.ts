/** The fixture clock fix, proven without a boot: seed into a temp data dir with an
 * injected clock and read the store, the sidebar's own age helper and the digest. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { quietRunLabel } from "../public/ui/digest-range.js";
import { relativeTime } from "../public/ui/project-picker.js";
import type { AgentEvent } from "./protocol.ts";
import { dailyDigest } from "./rpc/stats-daily.ts";
import { seedAt, SEED_CLOCK_AGE_MS } from "./seed-time.ts";
import { seedSession } from "./seed.ts";
import { resetDataDir, sessionsDir, setDataDir } from "./store/paths.ts";
import { replay } from "./store/replay.ts";
import { readEvents } from "./store/session-files.ts";

const FIXTURES = join(import.meta.dir, "fixtures");
const NOW = Date.UTC(2026, 11, 15, 10, 0, 0);
const BASE = "20261124-024000-1";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-seed-relative-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seed(value: string, now = NOW) {
	return seedSession({ value, fixturesDir: FIXTURES, now, say: () => {} });
}

function metaOf(id: string): Record<string, unknown> {
	return JSON.parse(readFileSync(join(sessionsDir(), `${id}.meta.json`), "utf8")) as Record<string, unknown>;
}

function dayOf(ms: number): string {
	const d = new Date(ms);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

test("the seeded session resolves to a recent age, and moving the boot moves it", () => {
	expect(seed("transcript").created).toBe(true);
	let meta = metaOf(BASE);
	expect(meta.atOffsetMs).toBeUndefined();
	expect(meta.createdAt).toBe(NOW - SEED_CLOCK_AGE_MS);
	expect(meta.updatedAt).toBe(meta.createdAt);
	expect(relativeTime(meta.updatedAt as number, NOW)).toBe("2h ago");

	const later = NOW + 3 * 60 * 60 * 1000;
	rmSync(sessionsDir(), { recursive: true, force: true });
	expect(seed("transcript", later).created).toBe(true);
	meta = metaOf(BASE);
	expect(meta.updatedAt).toBe(later - SEED_CLOCK_AGE_MS);
	expect(relativeTime(meta.updatedAt as number, later)).toBe("2h ago");
});

test("the written log keeps every row and turns offsets into usable epochs", () => {
	seed("transcript");
	const { events: written, torn } = readEvents(BASE);
	expect(torn).toBe(0);
	expect(written).toHaveLength(10);
	for (const event of written) {
		expect(event.at).toBeGreaterThan(NOW - SEED_CLOCK_AGE_MS - 1000);
		expect(event.at).toBeLessThanOrEqual(NOW);
	}
	const raw = readFileSync(join(FIXTURES, "transcript.jsonl"), "utf8");
	const expected = raw.split("\n").filter((line) => line.trim()).map((line) => {
		const event = JSON.parse(line) as Record<string, unknown>;
		const offset = event.atOffsetMs as number;
		delete event.atOffsetMs;
		return { ...event, at: seedAt(NOW, offset) } as AgentEvent;
	});
	expect(replay(written)).toEqual(replay(expected));
});

test("the digest leaves its empty state and counts the seeded session's day", () => {
	seed("transcript");
	const digest = dailyDigest(new Date(NOW), sessionsDir());
	expect(digest.ok).toBe(true);
	expect(digest.days).toHaveLength(7);
	const active = digest.days.filter(
		(day) => day.sessions > 0 || day.userTurns > 0 || day.assistantTurns > 0,
	);
	expect(active).toHaveLength(1);
	expect(active[0]).toMatchObject({
		date: dayOf(seedAt(NOW, 0)),
		sessions: 1,
		userTurns: 1,
		assistantTurns: 2,
		tokensIn: 118400,
		tokensOut: 2400,
		cost: 0.42,
	});
	const quiet = digest.days
		.filter((day) => !day.sessions && !day.userTurns && !day.assistantTurns)
		.map((day) => day.date);
	expect(quietRunLabel(quiet)).toContain("No activity");
});

test("the other transcript fixtures resolve from their own offset", () => {
	for (const [value, id, offset] of [
		["transcript-warn", "20261124-024100-1", 600000],
		["transcript-danger", "20261124-024200-1", 1200000],
	] as const) {
		rmSync(sessionsDir(), { recursive: true, force: true });
		expect(seed(value).id).toBe(id);
		expect(metaOf(id).updatedAt).toBe(seedAt(NOW, offset));
	}
});
