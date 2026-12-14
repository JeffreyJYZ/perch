/** A run's own gaps fail it: an undeclared no-seam, a duplicate frame, a lost destination. */
import { expect, test } from "bun:test";
import { fitsNote, runFailures } from "./run-check.ts";
import type { Row } from "./util.ts";

const row = (overrides: Partial<Row> = {}): Row => ({
	surface: "home",
	theme: "dark",
	accent: "green",
	path: "docs/design/preview/home-dark-real.png",
	bytes: "1",
	dims: "1x1",
	evidence: "pixel dark median 11",
	hash: "aaa",
	...overrides,
});

test("an undeclared no-seam fails the run, since the table promised a frame there", async () => {
	const rows = [
		row(),
		row({ surface: "provider", theme: "dark", path: "—", hash: undefined, evidence: 'no-seam: screenActions("provider") parks no action' }),
	];
	expect(await runFailures(rows)).toEqual([
		'no-seam provider dark: no-seam: screenActions("provider") parks no action',
	]);
});

test("two distinct surfaces with one hash fail the run", async () => {
	const rows = [
		row({ surface: "transcript", hash: "same", metrics: { scrollHeight: 900, clientHeight: 400, scrollTop: 0 } }),
		row({ surface: "home", hash: "same" }),
	];
	expect(await runFailures(rows)).toEqual(["transcript/dark and home/dark byte-identical"]);
});

test("a whole theme of shell-only frames fails the run", async () => {
	const surfaces = ["home", "tool-shell", "settings", "transcript", "about"];
	const rows = surfaces.map((surface) => row({ surface, hash: "5b67755e" }));
	const failures = await runFailures(rows);
	expect(failures.length).toBeGreaterThan(0);
	expect(failures[0]).toContain("byte-identical");
});

test("a transcript that fits its viewport is not a duplicate-frame finding", async () => {
	const rows = [
		row({ surface: "transcript", hash: "same", metrics: { scrollHeight: 400, clientHeight: 400, scrollTop: 0 } }),
		row({ surface: "transcript-bottom", hash: "same" }),
	];
	expect(await runFailures(rows)).toEqual([]);
	expect(fitsNote(rows)).toBe("fits-viewport (scrollHeight=400 clientHeight=400)");
});

test("a native panel is an honest non-frame and never a finding", async () => {
	const rows = [row({ surface: "preview", path: "—", hash: undefined, evidence: "native-panel: no webview" })];
	expect(await runFailures(rows)).toEqual([]);
});
