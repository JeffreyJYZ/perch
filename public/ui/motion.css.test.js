// One OS-level reduction guard for every transition and animation, plus the in-app
// setting. Durations come from the token layer; no sheet keeps a one-off timing.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const DIR = new URL(".", import.meta.url);
const css = (name) => readFileSync(new URL(name, DIR), "utf8");
const files = readdirSync(DIR).filter((name) => name.endsWith(".css"));
const plain = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "");
const STYLE = css("../style.css");
const TOKENS = css("tokens.css");

/** Ranges of @media blocks whose condition mentions prefers-reduced-motion. */
function guarded(source) {
	const text = plain(source);
	const spans = [];
	let from = 0;
	for (;;) {
		const at = text.indexOf("@media", from);
		if (at < 0) break;
		const open = text.indexOf("{", at);
		let depth = 0;
		let end = open;
		for (; end < text.length; end++) {
			if (text[end] === "{") depth++;
			else if (text[end] === "}" && --depth === 0) { end++; break; }
		}
		if (/prefers-reduced-motion/.test(text.slice(at, open))) spans.push([at, end]);
		from = end;
	}
	return spans;
}

test("the OS reduction guard switches off all motion for every element", () => {
	const spans = guarded(STYLE);
	expect(spans.length).toBeGreaterThan(0);
	const block = plain(STYLE).slice(...spans[0]);
	expect(block).toContain("*, *::before, *::after");
	expect(block).toContain("transition-duration: 0.01ms !important");
	expect(block).toContain("animation-duration: 0.01ms !important");
	expect(block).toContain("animation-iteration-count: 1 !important");
	// The in-app setting stays independent of the OS preference.
	expect(STYLE).toContain('[data-motion="reduce"] *, [data-motion="reduce"] *::before, [data-motion="reduce"] *::after');
});

test("every transition and animation declaration sits inside a reduced-motion guard", () => {
	const bare = [];
	for (const file of files) {
		const text = plain(css(file));
		const spans = guarded(text);
		for (const match of text.matchAll(/(?:^|[;{])\s*(transition|animation)\s*:\s*([^;]+)/g)) {
			const at = match.index + match[0].indexOf(match[1]);
			if (match[2].trim() === "none") continue; // this is the off-rule itself
			if (spans.some(([start, end]) => at >= start && at < end)) continue;
			// A sibling sheet may keep an unguarded declaration when its own reduce block
			// switches that same selector off for OS-level readers.
			const owner = text.slice(text.lastIndexOf("}", at) + 1, text.lastIndexOf("{", at)).trim().split(",").pop().trim();
			const paired = spans.some(([start, end]) => {
				const block = text.slice(start, end);
				return owner && block.includes(owner) && new RegExp(`${match[1]}:\\s*none`).test(block);
			});
			if (!paired) bare.push(`${file}: ${owner} ${match[1]}`);
		}
	}
	expect(bare, `unguarded motion: ${bare.join(", ")}`).toEqual([]);
});

test("four one-off durations collapse to two motion tokens", () => {
	expect(TOKENS).toContain("--p-motion-fast: 120ms");
	expect(TOKENS).toContain("--p-motion-slow: 180ms");
	for (const file of ["activity-chips.css", "about-pane.css", "browser-pane.css", "review-pane.css", "file-actions.css"]) {
		const source = css(file);
		expect(source, file).not.toMatch(/120ms|0\.15s|\.12s|\.15s/);
		expect(source, file).toMatch(/var\(--p-motion-(fast|slow)\)/);
	}
});
