import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "./protocol.ts";
import { SEED_ACTION, seedSession, type SeedOptions } from "./seed.ts";
import {
	resetDataDir,
	sessionLogPath,
	sessionMetaPath,
	sessionsDir,
	setDataDir,
} from "./store/paths.ts";
import { replay } from "./store/replay.ts";
import * as sessions from "./store/session.ts";

const FIXTURES = join(import.meta.dir, "fixtures");
const FIXTURE = "transcript";
const ID = "20261124-024000-1";
const ROWS = [
	"user",
	"assistant",
	"tool",
	"read",
	"diff",
	"thinking",
	"error",
	"assistant",
];

type Row = Record<string, unknown> & { kind?: string };
type Parked = Array<[string, Record<string, unknown> | undefined]>;

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-seed-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seed(extra: SeedOptions = {}) {
	return seedSession({
		value: FIXTURE,
		fixturesDir: FIXTURES,
		say: () => {},
		...extra,
	});
}

function collector() {
	const parked: Parked = [];
	return {
		parked,
		enqueue: (action: string, args?: Record<string, unknown>) => {
			parked.push([action, args]);
			return action;
		},
	};
}

test("seeding writes a session the loader reads back with the expected row count and types", () => {
	const { parked, enqueue } = collector();
	const result = seed({ enqueue });
	expect(result.id).toBe(ID);
	expect(result.created).toBe(true);
	expect(existsSync(sessionMetaPath(ID))).toBe(true);
	expect(existsSync(sessionLogPath(ID))).toBe(true);
	const opened = sessions.open(ID);
	expect(opened.meta.title).toBe("Transcript row tour");
	expect(opened.items.map((item) => String(item.kind))).toEqual(ROWS);
	expect(parked).toEqual([[SEED_ACTION, { id: ID }]]);
});

test("fixture covers every row type the redesign touched (assert the set)", () => {
	const events = readFileSync(join(FIXTURES, `${FIXTURE}.jsonl`), "utf8")
		.split("\n")
		.filter((line) => line.trim().length > 0)
		.map((line) => JSON.parse(line) as AgentEvent);
	const rows = replay(events) as unknown as Row[];
	const codes = String(rows.find((r) => r.kind === "read")?.code ?? "").split(
		"\n",
	);
	const diff = String(rows.find((r) => r.kind === "diff")?.diff ?? "");
	const coverage: Array<[string, (row: Row) => boolean]> = [
		[
			"user:two-paragraphs",
			(r) => r.kind === "user" && String(r.text ?? "").includes("\n\n"),
		],
		[
			"assistant:inline-code",
			(r) =>
				r.kind === "assistant" &&
				r.streaming !== true &&
				String(r.text ?? "").includes("`"),
		],
		[
			"tool:collapsed-duration",
			(r) =>
				r.kind === "tool" &&
				typeof r.metric === "string" &&
				typeof r.status === "string",
		],
		["read:ts-six-lines", (r) => r.kind === "read" && codes.length === 6],
		[
			"diff:hunk-2add-2del",
			(r) =>
				r.kind === "diff" &&
				r.added === 2 &&
				r.removed === 2 &&
				diff.includes("@@"),
		],
		["thinking:done", (r) => r.kind === "thinking" && r.streaming === false],
		[
			"error:exit-file-line",
			(r) =>
				r.kind === "error" &&
				typeof r.exit === "number" &&
				/\S+\.ts:\d+/.test(String(r.message ?? "")),
		],
		[
			"assistant:streaming-caret",
			(r) =>
				r.kind === "assistant" &&
				r.streaming === true &&
				String(r.text ?? "").length > 0,
		],
	];
	const found = new Set(
		coverage.filter(([, match]) => rows.some(match)).map(([tag]) => tag),
	);
	const expected = new Set(coverage.map(([tag]) => tag));
	expect([...found].sort()).toEqual([...expected].sort());
});

test("bundle marker refuses the seam and writes nothing", () => {
	const { parked, enqueue } = collector();
	const lines: string[] = [];
	const result = seed({
		bundleMarker: ".app/Contents/MacOS/",
		enqueue,
		say: (line) => lines.push(line),
	});
	expect(result.id).toBeUndefined();
	expect(result.reason).toContain("dev-only");
	expect(existsSync(sessionsDir())).toBe(false);
	expect(parked).toEqual([]);
	expect(lines).toHaveLength(1);
});

test("seeding twice does not duplicate the session", () => {
	const first = seed();
	const second = seed();
	expect(second.id).toBe(ID);
	expect(second.created).toBe(false);
	expect(
		readdirSync(sessionsDir()).filter((name) => name.endsWith(".meta.json")),
	).toEqual([`${ID}.meta.json`]);
	expect(
		readdirSync(sessionsDir()).filter((name) => name.endsWith(".jsonl")),
	).toEqual([`${ID}.jsonl`]);
});
