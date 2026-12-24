/**
 * Fake dumps through the real parser and the real gate: a zero-element row must
 * fail by name, and a truncated row must warn with both counts without failing.
 */
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coverage } from "./completeness.ts";
import { publish } from "./publish.ts";
import { assembleRun } from "./surface-run.ts";

const element = (i: number): Record<string, unknown> => ({
	i,
	parent: -1,
	tag: "div",
	id: "",
	classes: [],
	role: "",
	href: "",
	align: "",
	hidden: false,
	ariaHidden: "",
	tabindex: "",
	disabled: false,
	authoredMargin: "",
	text: "",
	rect: { x: 0, y: 0, w: 100, h: 20, right: 100, bottom: 20 },
	scroll: { w: 100, h: 20, cw: 100, ch: 20 },
	style: {},
});

/** The line crust prints once a probe window sits on a Space no display shows. */
const PLACED = "  space     window 501 on Space 12, which no display shows";

/** One log line per element, in the shape `parseDump` reads from the plugin log. */
const dump = (rows: number, count: number | undefined): string => {
	const lines = Array.from({ length: rows }, (_, i) =>
		`2026-01-01T00:00:00Z INFO plugin log.write geometry:element ${JSON.stringify(element(i))}`,
	);
	if (count !== undefined) lines.push(`2026-01-01T00:00:01Z INFO plugin log.write geometry dump ${count} elements`);
	return `${PLACED}\n${lines.join("\n")}\n`;
};

const SURFACES = [
	{ name: "keyboard-shortcuts", theme: "dark" },
	{ name: "appearance", theme: "dark" },
] as const;

function withQuiet<T>(body: () => T): { result: T; text: string } {
	const lines: string[] = [];
	const original = console.log;
	console.log = (line?: unknown) => void lines.push(String(line));
	try {
		return { result: body(), text: lines.join("\n") };
	} finally {
		console.log = original;
	}
}

function scratch<T>(body: (path: string) => T): T {
	const dir = mkdtempSync(join(tmpdir(), "geometry-assemble-"));
	try {
		return body(join(dir, "report.md"));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

const args = (runs: ReturnType<typeof assembleRun>[], path: string) => ({
	runs,
	gap: coverage(runs, SURFACES),
	failures: [],
	focusStart: "Ghostty",
	focusEnd: "Ghostty",
	reportPath: path,
	commit: "test",
	flags: "test",
});

test("a dump that reported zero elements is unmeasured, named with the harness signals", () => {
	const run = assembleRun({
		surface: { name: "keyboard-shortcuts", theme: "dark" },
		logText: dump(0, 0),
		frame: true,
		alive: 0,
	});
	expect(run.count).toBe(0);
	expect(run.signals).toEqual(["dump reported 0 elements"]);
});

test("a boot that took no frame, no count line and left the active Space names all three", () => {
	const run = assembleRun({
		surface: { name: "appearance", theme: "dark" },
		logText: `${PLACED}\n2026-01-01T00:00:00Z INFO crust window created on active space 0, collection 130\n`,
		frame: false,
		alive: 0,
	});
	expect(run.signals).toEqual(["capture missing", "no count line", "on active space 0"]);
});

test("a zero-element row fails the run by name, separately from a violation", () => {
	scratch((path) => {
		const runs = [
			assembleRun({
				surface: { name: "keyboard-shortcuts", theme: "dark" },
				logText: dump(0, 0),
				frame: true,
				alive: 0,
			}),
			assembleRun({
				surface: { name: "appearance", theme: "dark" },
				logText: dump(40, 40),
				frame: true,
				alive: 0,
			}),
		];
		const { result, text } = withQuiet(() => publish(args(runs, path)));
		expect(result).toBe(1);
		expect(text).toContain("unmeasured: keyboard-shortcuts-dark measured 0 elements");
		expect(text).toContain("harness refused, not a UI failure: dump reported 0 elements");
		expect(text).toContain("violations 0 · unmeasured 1");
		expect(readFileSync(path, "utf8")).toContain("**UNMEASURED**");
	});
});

test("a space refusal fails the row by name even when elements arrived", () => {
	const refusal =
		'crust: testing.space "own" could not place this window: every Space is shown by a display (2781); a move would be visible';
	const run = assembleRun({
		surface: { name: "appearance", theme: "dark" },
		logText: `${refusal}\n${dump(40, 40)}`,
		frame: true,
		alive: 0,
	});
	expect(run.count).toBe(40);
	expect(run.harness).toBe(1);
	expect(run.signals?.some((signal) => signal.startsWith("space refused: "))).toBe(true);
});

test("a boot that proved no hidden Space fails the row by name", () => {
	const run = assembleRun({
		surface: { name: "appearance", theme: "dark" },
		logText: dump(40, 40).replace(PLACED, ""),
		frame: true,
		alive: 0,
	});
	expect(run.harness).toBe(1);
	expect(run.signals?.some((signal) => signal.startsWith("space not placed: "))).toBe(true);
});

test("a truncated dump warns with both counts and does not fail the run", () => {
	scratch((path) => {
		const runs = [
			assembleRun({
				surface: { name: "appearance", theme: "dark" },
				logText: dump(12, 12),
				frame: true,
				alive: 0,
			}),
			assembleRun({
				surface: { name: "keyboard-shortcuts", theme: "dark" },
				logText: dump(40, 40),
				frame: true,
				alive: 0,
			}),
		];
		const { result, text } = withQuiet(() =>
			publish({ ...args(runs, path), previous: new Map([["appearance-dark", 512]]) }),
		);
		expect(result).toBe(0);
		expect(text).toContain("shrink: appearance-dark measured 12 elements, 2% of previous 512");
		expect(text).toContain("unmeasured 0 · warnings 1");
		expect(readFileSync(path, "utf8")).toContain("Warning — appearance-dark measured 12 elements");
	});
});
