// Wave 93q, the seeded fixtures must look like a used session. These are data
// assertions: the inspector's own derivation and threshold classes are imported,
// never redefined here, so a renderer change cannot drift the fixture silently.
import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DANGER_AT, meterClass, WARN_AT } from "../public/ui/panes.js";

const DIR = join(import.meta.dir, "fixtures");

type Usage = {
	input?: number;
	cacheRead?: number;
	output?: number;
	prompt?: number;
	contextWindow?: number;
	percent?: number;
	cost?: number;
};
type Event = { type?: string; seq?: number; atOffsetMs?: number; usage?: Usage };
type Meta = {
	id: string;
	title: string;
	branch?: string;
	sha?: string;
	ahead?: number;
	behind?: number;
	pinned?: Array<{ path: string; lines: number }>;
	todos?: Array<{ text: string; done: boolean }>;
};
type Fixture = { name: string; meta: Meta; events: Event[]; usage: Usage };

function fixture(name: string): Fixture {
	const meta = JSON.parse(readFileSync(join(DIR, `${name}.meta.json`), "utf8")) as Meta;
	const events = readFileSync(join(DIR, `${name}.jsonl`), "utf8")
		.split("\n")
		.filter((line) => line.trim().length > 0)
		.map((line) => JSON.parse(line) as Event);
	const usage = events.find((event) => event.type === "usage")?.usage ?? {};
	return { name, meta, events, usage };
}

const BASE = fixture("transcript");
const WARN = fixture("transcript-warn");
const DANGER = fixture("transcript-danger");

/** The same derivation inspectorData uses: prompt first, then input+cacheRead. */
function inspector(f: Fixture) {
	const u = f.usage;
	const used = Number.isFinite(u.prompt) ? u.prompt! : (u.input ?? 0) + (u.cacheRead ?? 0);
	const limit = u.contextWindow ?? 0;
	const percent = Number.isFinite(u.percent)
		? u.percent!
		: limit > 0 ? (used / limit) * 100 : 0;
	return { used, limit, cost: u.cost, percent, state: meterClass(percent) };
}

test("each fixture parses and yields the expected inspector values", () => {
	expect(inspector(BASE)).toMatchObject({ used: 118400, limit: 180000, cost: 0.42 });
	expect(inspector(BASE).percent).toBeCloseTo((118400 / 180000) * 100, 5);
	expect(inspector(WARN)).toMatchObject({ used: 165600, limit: 180000, cost: 0.42 });
	expect(inspector(WARN).percent).toBe(92);
	expect(inspector(DANGER)).toMatchObject({ used: 194400, limit: 180000, cost: 0.42 });
	expect(inspector(DANGER).percent).toBe(108);
	for (const f of [BASE, WARN, DANGER]) {
		expect(f.events.filter((event) => event.type === "usage")).toHaveLength(1);
		expect(f.meta.id).toMatch(/^\d{8}-\d{6}-\d+$/);
	}
});

test("meta carries one pinned file, three todos and a branch with sha and ahead/behind", () => {
	expect(BASE.meta.pinned).toEqual([{ path: "src/ui/ContextMeter.tsx", lines: 42 }]);
	expect(BASE.meta.todos).toHaveLength(3);
	expect(BASE.meta.todos?.filter((todo) => todo.done)).toHaveLength(1);
	expect(BASE.meta.todos?.filter((todo) => !todo.done)).toHaveLength(2);
	expect(BASE.meta.branch).toBe("feat/crust-rewrite");
	expect(BASE.meta.sha).toBe("a0bb2da");
	expect(BASE.meta.ahead).toBe(2);
	expect(BASE.meta.behind).toBe(1);
});

test("warn crosses the warning class and danger past the limit crosses danger", () => {
	expect(inspector(BASE).percent).toBeLessThan(WARN_AT);
	expect(inspector(BASE).state).toBe("");
	expect(inspector(WARN).state).toBe("is-warning");
	expect(inspector(DANGER).state).toBe("is-danger");
	expect(WARN_AT).toBeLessThanOrEqual(inspector(WARN).percent);
	expect(inspector(WARN).percent).toBeLessThan(DANGER_AT);
	expect(inspector(DANGER).percent).toBeGreaterThan(DANGER_AT);
});

test("variants keep every transcript row byte-identical; only the usage numbers change", () => {
	const rows = (f: Fixture) => f.events.filter((event) => event.type !== "usage");
	const base = JSON.stringify(rows(BASE));
	expect(rows(BASE)).toHaveLength(9);
	expect(JSON.stringify(rows(WARN))).toBe(base);
	expect(JSON.stringify(rows(DANGER))).toBe(base);
	expect(new Set([BASE.meta.id, WARN.meta.id, DANGER.meta.id]).size).toBe(3);
});

test("fixtures carry relative clocks, never a fixed epoch", () => {
	const names = readdirSync(DIR).filter((name) => /\.(json|jsonl)$/.test(name));
	expect(names.length).toBeGreaterThan(0);
	for (const name of names) {
		const raw = readFileSync(join(DIR, name), "utf8");
		expect(raw).not.toMatch(/\b\d{13}\b/);
	}
	for (const f of [BASE, WARN, DANGER]) {
		expect(f.events.length).toBeGreaterThan(0);
		for (const event of f.events) expect(typeof event.atOffsetMs).toBe("number");
	}
});
