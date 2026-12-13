/**
 * The spacing half of the token drift cannot be a rename: the three most frequent
 * raw spacing values have no `--p-space-*` token of the same value, so a replacement
 * would change the rendered size. This pins that gap instead of pretending the
 * batch was done, and pins the census so a new token (or drift) forces an edit.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { countSpacingHits, pxTokens, table } from "./css-tokens.ts";

const root = join(import.meta.dir, "..", "..");
const tokens = pxTokens(readFileSync(join(root, "public/ui/tokens.css"), "utf8"));

// Top three off-grid values from `docs/design/token-drift.md`, measured on HEAD.
const GAPS = new Map([
	["6", 71],
	["10", 41],
	["2", 32],
]);

const space = new Map(
	[...tokens.entries()].filter(([name]) => name.startsWith("--p-space-")).map(([name, px]) => [
		name,
		px,
	]),
);

test("the space scale holds no step at 6, 10 or 2px", () => {
	const values = new Set(space.values());
	for (const size of GAPS.keys()) {
		expect(values.has(Number(size)), `${size}px must have no --p-space token`).toBe(false);
	}
});

test("so the top three raw values stay literal, at their measured counts", () => {
	const hits = countSpacingHits(root);
	const observed = new Map([...GAPS.keys()].map((size) => [size, hits.get(size) ?? 0]));
	expect(table(observed)).toEqual(table(GAPS));
});

test("every --p-space-* token is a whole step the gap sizes are not", () => {
	expect([...space.entries()].sort()).toEqual(
		[
			["--p-space-1", 4],
			["--p-space-2", 8],
			["--p-space-3", 12],
			["--p-space-4", 16],
			["--p-space-5", 20],
			["--p-space-6", 24],
			["--p-space-8", 32],
		].sort(),
	);
});
