/**
 * The spacing half of the token drift: the three most frequent raw spacing values
 * have no `--p-space-*` token, so gap declarations now name them through `--p-gap-*`
 * tokens at their exact old values. Padding and margin hits stay literal; this pins
 * both the gap guard and the remaining census so drift forces an edit.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { countGapHits, countSpacingHits, pxTokens, table } from "./css-tokens.ts";

const root = join(import.meta.dir, "..", "..");
const tokens = new Map([
	...pxTokens(readFileSync(join(root, "public/ui/tokens.css"), "utf8")),
	...pxTokens(readFileSync(join(root, "public/ui/tokens-offscale.css"), "utf8")),
]);

// Top three off-grid values from `docs/design/token-drift.md`. The gap sweep named
// the gap-declaration hits at their old values; padding and margin hits remain
// literal and are pinned here at their post-sweep counts.
const GAPS = new Map([
	["6", 47],
	["10", 34],
	["2", 26],
]);

const GAP_TOKENS = new Map([
	["--p-gap-2", 2],
	["--p-gap-6", 6],
	["--p-gap-10", 10],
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

test("every gap token resolves to the literal it replaced", () => {
	for (const [token, literal] of GAP_TOKENS) {
		expect(tokens.get(token), `${token} must resolve to ${literal}px`).toBe(literal);
	}
});

test("no raw 2px, 6px or 10px survives in a gap declaration", () => {
	const hits = countGapHits(root);
	for (const size of GAP_TOKENS.values()) {
		expect(hits.get(String(size)) ?? 0, `gap ${size}px still literal`).toBe(0);
	}
});

test("so the top three raw values stay literal outside gaps, at their measured counts", () => {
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
