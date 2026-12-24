/** The summary prints every verdict line; a landing count must never be sliced away. */
import { expect, test } from "bun:test";
import { printSummary } from "./report.ts";
import type { Row } from "./util.ts";

const ROWS: Row[] = [
	{
		surface: "home",
		theme: "dark",
		accent: "green",
		path: "docs/design/preview/home-dark-real.png",
		bytes: "230572",
		dims: "2880x1616",
		evidence: "pixel dark median 23 mean 26",
	},
];

test("printSummary keeps the landing verdict instead of slicing the head", () => {
	const out: string[] = [];
	const original = console.log;
	console.log = (line?: unknown) => void out.push(String(line));
	try {
		printSummary(
			ROWS,
			[],
			[
				"flags none (full baseline)",
				"processes crust/src/runtime: baseline 0 after 0",
				"focus unchanged",
				"surfaces 44 (one boot per surface)",
				"landed 42/42 destinations re-read and hash-matched to their source",
				"note: one-boot-per-theme was tried and removed.",
				"wall 120000ms for 44 surfaces",
				"exit 0 (42 frames)",
			],
			0,
			42,
		);
	} finally {
		console.log = original;
	}
	const text = out.join("\n");
	expect(text).toContain("landed 42/42 destinations re-read and hash-matched to their source");
	expect(text).toContain("surfaces 44 (one boot per surface)");
	expect(text).not.toContain("note: one-boot-per-theme");
	expect(text).toContain("exit 0 (42 frames)");
});
