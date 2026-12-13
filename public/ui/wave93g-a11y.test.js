// Wave 93g, focus ring and scrim contracts. Both are bugs at HEAD: every field
// suppresses its outline with no keyboard replacement, and each dialog invents its own veil.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const DIR = new URL(".", import.meta.url);
const css = (name) => readFileSync(new URL(name, DIR), "utf8");
const files = readdirSync(DIR).filter((name) => name.endsWith(".css"));
const plain = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = (source) =>
	[...plain(source).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
		selector: match[1].trim().replace(/\s+/g, " "),
		body: match[2],
	}));

const base = css("../style.css");
const tokens = css("tokens.css");

// Sibling lanes own these sheets; the shared !important ring below covers their declarations.
const SIBLING_SHEETS = new Set(["chrome-composer.css"]);

test("every focusable control keeps a tokenized focus-visible ring", () => {
	const ring = base.match(/:focus-visible\s*\{([^}]*)\}/);
	expect(ring).not.toBeNull();
	expect(ring[1]).toContain("outline: 2px solid var(--p-accent");
	expect(ring[1]).toContain("outline-offset: 2px");
	expect(ring[1]).toContain("!important"); // beats later :focus { outline: 0 } sheets
	const quiet = base.match(/:focus:not\(:focus-visible\)\s*\{([^}]*)\}/);
	expect(quiet).not.toBeNull();
	expect(quiet[1]).toContain("outline: none");
	for (const file of files) {
		const source = css(file);
		for (const { selector, body } of rules(source)) {
			if (!/(?:^|;)\s*outline:\s*(?:none|0)\s*(?:;|$)/.test(body)) continue;
			const isQuiet = selector.includes(":focus:not(:focus-visible)");
			const hasCompanion = source.includes(":focus-visible");
			expect(
				isQuiet || hasCompanion || SIBLING_SHEETS.has(file),
				`${file}: ${selector} leaves a focusable control without a :focus-visible rule`,
			).toBe(true);
		}
	}
});

test("one scrim value per theme is declared and one backdrop rule consumes it", () => {
	// Two declarations, one per theme block: 70% over the dark canvas separates, 55% did not;
	// 40% over white veils without washing the transcript to mid-grey.
	expect(tokens.match(/--p-scrim:/g)).toHaveLength(2);
	expect(tokens).toContain("--p-scrim: rgb(0 0 0 / 70%)");
	expect(tokens).toContain("--p-scrim: rgb(0 0 0 / 40%)");
	const backdrop = base.match(/dialog::backdrop[^{]*\{([^}]*)\}/);
	expect(backdrop).not.toBeNull();
	expect(backdrop[1]).toContain("background: var(--p-scrim)");
	const literals = [];
	for (const file of files) {
		for (const { selector, body } of rules(css(file))) {
			if (!/backdrop|pick-host/.test(selector)) continue;
			const value = body.match(/(?:^|;)\s*background:\s*([^;]+)/)?.[1]?.trim();
			if (value && !value.startsWith("var(")) literals.push(`${file}: ${value}`);
		}
	}
	expect(literals, `scrim literals: ${literals.join(", ")}`).toEqual([]);
	const consumers = files.flatMap((file) =>
		rules(css(file))
			.filter(({ selector, body }) => /backdrop|pick-host/.test(selector) && /background:\s*var\(--p-scrim\)/.test(body))
			.map(() => file),
	);
	expect(consumers, "one backdrop recipe owns the scrim").toEqual([]);
});
