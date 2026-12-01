/** An undeclared no-seam row must fail the run; a declared one is an honest non-frame. */
import { expect, test } from "bun:test";
import { rowSucceeds, undeclaredNoSeam } from "./failure.ts";
import type { Row } from "./util.ts";

const row = (surface: string, evidence: string): Row => ({
	surface,
	theme: "dark",
	accent: "green",
	path: "—",
	bytes: "—",
	dims: "—",
	evidence,
});

const NO_SEAM = 'no-seam: screenActions("provider") parks no action';

test("a no-seam row still counts as a successful attempt, so it is not retried", () => {
	expect(rowSucceeds(row("provider", NO_SEAM))).toBe(true);
});

test("an undeclared no-seam fails the run, naming the surface, theme and reason", () => {
	expect(undeclaredNoSeam([row("provider", NO_SEAM)], new Set())).toEqual([
		"no-seam provider dark: no-seam: screenActions(\"provider\") parks no action",
	]);
});

test("a declared no-seam stays a recorded non-frame and fails nothing", () => {
	expect(undeclaredNoSeam([row("provider", NO_SEAM)], new Set(["provider"]))).toEqual([]);
});

test("frames, native panels and other failures never become undeclared no-seam rows", () => {
	const rows: Row[] = [
		{ ...row("home", "pixel dark median 11"), path: "docs/design/preview/home-dark-real.png" },
		row("preview", "native-panel: the preview panel is native"),
		row("notes", "boot timeout: ui.state not dispatched within 8000ms"),
	];
	expect(undeclaredNoSeam(rows, new Set())).toEqual([]);
});
