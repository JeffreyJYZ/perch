/** The one exit path writes the report even when the run is short, and labels it. */
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coverage } from "./completeness.ts";
import { publish } from "./publish.ts";
import type { SurfaceRun } from "./report.ts";

const SURFACES = [
	{ name: "home", theme: "dark" },
	{ name: "home", theme: "light" },
	{ name: "notes", theme: "dark" },
] as const;

const run = (surface: string, theme: string, violations = 0, count = 1): SurfaceRun => ({
	surface,
	theme,
	count,
	violations: Array.from({ length: violations }, (_, i) => ({
		surface,
		theme,
		element: `#e${i}`,
		rule: "grid",
		measured: "5px",
		expected: "4px",
	})),
	evidence: "capture ok",
});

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
	const dir = mkdtempSync(join(tmpdir(), "geometry-publish-"));
	try {
		return body(join(dir, "report.md"));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

const args = (runs: SurfaceRun[], path: string) => ({
	runs,
	gap: coverage(runs, SURFACES),
	failures: [],
	focusStart: "Ghostty",
	focusEnd: "Ghostty",
	reportPath: path,
	commit: "test",
	flags: "none (full baseline)",
});

test("a complete clean run exits 0 and writes no partial marker", () => {
	scratch((path) => {
		const runs = [run("home", "dark"), run("home", "light"), run("notes", "dark")];
		const { result, text } = withQuiet(() => publish(args(runs, path)));
		expect(result).toBe(0);
		expect(text).toContain("rows 3/3 complete");
		expect(text).not.toContain("(partial)");
		expect(readFileSync(path, "utf8")).not.toContain("PARTIAL");
	});
});

test("a short run exits 1, writes a partial report and names the last surface", () => {
	scratch((path) => {
		const runs = [run("home", "dark"), run("notes", "dark")];
		const { result, text } = withQuiet(() => publish(args(runs, path)));
		expect(result).toBe(1);
		expect(text).toContain("(partial)");
		expect(text).toContain("rows 2/3");
		expect(text).toContain("last surface notes-dark");
		const report = readFileSync(path, "utf8");
		expect(report).toContain("**PARTIAL — not a baseline.** 2/3 rows measured.");
		expect(report).toContain("## notes (dark)");
	});
});

test("a violation still exits 1 on a complete run", () => {
	scratch((path) => {
		const runs = [run("home", "dark", 1), run("home", "light"), run("notes", "dark")];
		const { result, text } = withQuiet(() => publish(args(runs, path)));
		expect(result).toBe(1);
		expect(text).toContain("rows 3/3 complete");
		expect(text).toContain("1 violations");
	});
});

test("a chain failure lands as the probe row and is harness, not a violation", () => {
	scratch((path) => {
		const runs = [run("home", "dark"), run("home", "light"), run("notes", "dark")];
		const { result, text } = withQuiet(() =>
			publish({ ...args(runs, path), failures: ["chain leak: after 1"] }),
		);
		expect(result).toBe(1);
		expect(text).toContain("unmeasured 0");
		const report = readFileSync(path, "utf8");
		expect(report).toContain("## <probe> (-)");
		expect(report).not.toContain("PARTIAL");
	});
});

test("a zero-element row fails by name even when every selected row reported", () => {
	scratch((path) => {
		const runs = [
			run("home", "dark", 0, 0),
			run("home", "light"),
			run("notes", "dark"),
		];
		runs[0]!.signals = ["capture missing", "no count line", "on active space 0"];
		const { result, text } = withQuiet(() => publish(args(runs, path)));
		expect(result).toBe(1);
		expect(text).toContain("rows 3/3 complete");
		expect(text).toContain("unmeasured: home-dark measured 0 elements");
		expect(text).toContain("harness refused, not a UI failure: capture missing, no count line, on active space 0");
		expect(text).toContain("violations 0 · unmeasured 1");
		const report = readFileSync(path, "utf8");
		expect(report).toContain("**UNMEASURED** — home-dark measured 0 elements");
		expect(report).toContain("**1 unmeasured**");
	});
});

test("a shrunken row warns with both counts and still exits 0", () => {
	scratch((path) => {
		const runs = [run("home", "dark", 0, 41), run("home", "light"), run("notes", "dark")];
		const { result, text } = withQuiet(() =>
			publish({ ...args(runs, path), previous: new Map([["home-dark", 512]]) }),
		);
		expect(result).toBe(0);
		expect(text).toContain("shrink: home-dark measured 41 elements, 8% of previous 512");
		expect(text).toContain("violations 0 · unmeasured 0 · warnings 1");
		expect(readFileSync(path, "utf8")).toContain("Warning — home-dark measured 41 elements");
	});
});
