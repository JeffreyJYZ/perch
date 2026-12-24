/**
 * Proof for the type half of the token refactor: every literal px font size that
 * had a token of the same value was replaced, and the token resolves to exactly the
 * literal it replaced. The before table is the census in `docs/design/token-drift.md`
 * measured on HEAD 1956c4f; the after table is empty: the off-scale sizes gained
 * tokens at their old values in `tokens-offscale.css`. A fresh literal fails here.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allDecls, countSizes, pxTokens, table } from "./css-tokens.ts";

const root = join(import.meta.dir, "..", "..");
const tokens = new Map([
	...pxTokens(readFileSync(join(root, "public/ui/tokens.css"), "utf8")),
	...pxTokens(readFileSync(join(root, "public/ui/tokens-offscale.css"), "utf8")),
]);

// The literal each token replaced. Size tokens only: the `-line` twins are heights.
const REPLACED = new Map([
	["--p-type-micro-size", 11],
	["--p-type-xs-size", 12],
	["--p-type-sm-size", 13],
	["--p-type-md-size", 14],
	["--p-type-xxxs-size", 9],
	["--p-type-xxs-size", 10],
	["--p-type-fine-size", 12.5],
	["--p-type-ml-size", 15],
	["--p-type-xl-size", 20],
]);

// Census on HEAD: 220 declarations carried a literal px size, plus 5 in the two root sheets.
const BEFORE = new Map([
	["11", 82],
	["12", 66],
	["13", 37],
	["14", 1],
	["10", 33],
	["9", 3],
	["12.5", 2],
	["20", 1],
	["15", 2],
]);

// After the refactor: every off-scale size has a token at its old value, so no
// literal px font size remains in any shipped or root sheet.
const AFTER = new Map<string, number>([]);

test("every token used resolves to the literal it replaced", () => {
	for (const [token, literal] of REPLACED) {
		expect(tokens.get(token), `${token} must resolve to ${literal}px`).toBe(literal);
	}
});

test("no replaced size survives as a literal font declaration", () => {
	const counts = countSizes(allDecls(root));
	for (const [, literal] of REPLACED) {
		expect(counts.get(String(literal)) ?? 0, `${literal}px still literal`).toBe(0);
	}
});

test("remaining literals are exactly the sizes with no token", () => {
	const counts = countSizes(allDecls(root));
	expect(table(counts)).toEqual(table(AFTER));
});

test("replaced count is before minus after, and every gap is a tokenless size", () => {
	const before = [...BEFORE.values()].reduce((sum, n) => sum + n, 0);
	const after = [...AFTER.values()].reduce((sum, n) => sum + n, 0);
	const tokenised = new Set([...REPLACED.values()].map(String));
	expect(before - after).toBe(227);
	for (const size of tokenised) expect(BEFORE.has(size)).toBe(true);
	for (const size of AFTER.keys()) expect(tokenised.has(size)).toBe(false);
});

test("a font declaration never mixes a size token with a leftover literal", () => {
	for (const decl of allDecls(root)) {
		const tokenised = decl.value.includes("var(--p-type-");
		expect(tokenised && /[0-9.]+px/.test(decl.value), `${decl.sheet}: ${decl.value}`).toBe(false);
	}
});

test("a font-size property only ever names a -size token, never a -line height", () => {
	for (const decl of allDecls(root)) {
		if (decl.prop !== "font-size") continue;
		for (const match of decl.value.matchAll(/var\((--p-type-[a-z]+)-(line|size)\)/g)) {
			expect(match[2], `${decl.sheet}: ${decl.value}`).toBe("size");
		}
	}
});
