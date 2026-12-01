/**
 * `bun check` reads tsconfig's include, which covers `src`, `public` and `main.ts`
 * but not `scripts`. A dropped import in the capture entry therefore type-checked
 * clean and only threw at the end of a nine-minute run, after every frame had
 * landed. This gate closes that hole without adding `scripts` to the app's build.
 *
 * It is a name check, not a type check: every called identifier must be imported,
 * declared in the file, or a known global. That is exactly the `classifyFocus is
 * not defined` class of failure.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const ENTRY = new URL("../capture-surfaces.ts", import.meta.url);

/** Globals the entry may call without importing them. */
const GLOBALS = new Set([
	"Bun", "Date", "Error", "JSON", "Map", "Math", "Number", "Object", "Promise", "Set",
	"String", "Symbol", "URL", "console", "decodeURIComponent", "encodeURIComponent",
	"parseFloat", "parseInt", "process", "setTimeout", "clearTimeout", "structuredClone",
	"fetch", "TextDecoder", "TextEncoder", "Intl", "RegExp", "Boolean", "Array",
]);

/** Reserved words and statement forms that can precede a `(` without being a call. */
const KEYWORDS = new Set([
	"if", "for", "while", "switch", "catch", "function", "return", "typeof", "new",
	"await", "async", "else", "do", "throw", "delete", "void", "in", "of", "instanceof",
	"import",
]);

/** Strip comments and the contents of string/template literals, keeping line shape. */
function code(source: string): string {
	let out = "";
	let i = 0;
	const blank = (text: string) => text.replace(/[^\n]/g, " ");
	while (i < source.length) {
		const two = source.slice(i, i + 2);
		if (two === "//") {
			const end = source.indexOf("\n", i);
			const stop = end < 0 ? source.length : end;
			out += blank(source.slice(i, stop));
			i = stop;
			continue;
		}
		if (two === "/*") {
			const end = source.indexOf("*/", i + 2);
			const stop = end < 0 ? source.length : end + 2;
			out += blank(source.slice(i, stop));
			i = stop;
			continue;
		}
		const char = source[i]!;
		if (char === '"' || char === "'" || char === "`") {
			let j = i + 1;
			while (j < source.length && source[j] !== char) j += source[j] === "\\" ? 2 : 1;
			out += char + blank(source.slice(i + 1, Math.min(j, source.length))) + (source[j] ?? "");
			i = Math.min(j + 1, source.length);
			continue;
		}
		out += char;
		i += 1;
	}
	return out;
}

function names(source: string): { known: Set<string>; called: Set<string> } {
	const body = code(source);
	const known = new Set<string>();
	// Every imported binding: default, `* as ns`, and `{ a, b as c }` across lines.
	for (const [, clause] of body.matchAll(/import\s+([\s\S]+?)from\s+"[^"]+";/g)) {
		const text = String(clause).replace(/\s+/g, " ");
		const braced = text.match(/\{([\s\S]*)\}/);
		if (braced) {
			for (const item of braced[1]!.split(",")) {
				const name = item.trim().split(/\s+as\s+/).pop()?.trim();
				if (name) known.add(name.replace(/^type /, ""));
			}
		}
		const head = braced ? text.slice(0, text.indexOf("{")) : text;
		for (const part of head.split(",")) {
			const name = part.trim().replace(/^type\s+/, "").replace(/^\*\s+as\s+/, "");
			if (name) known.add(name);
		}
	}
	// Top-level declarations, including `async function`.
	for (const [, name] of body.matchAll(
		/(?:^|\n)(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface)\s+([A-Za-z_$][\w$]*)/g,
	)) {
		known.add(String(name));
	}
	// Destructured locals: `const { a, b } = …`
	for (const [, list] of body.matchAll(/(?:const|let|var)\s+\{([^}]*)\}\s*=/g)) {
		for (const item of String(list).split(",")) {
			const name = item.trim().split(":").pop()?.trim();
			if (name) known.add(name);
		}
	}
	const called = new Set<string>();
	for (const [, name] of body.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
		const identifier = String(name);
		if (!KEYWORDS.has(identifier)) called.add(identifier);
	}
	return { known, called };
}

test("every identifier the capture entry calls is imported, declared, or a global", () => {
	const { known, called } = names(readFileSync(ENTRY, "utf8"));
	const missing = [...called].filter((name) => !known.has(name) && !GLOBALS.has(name));
	expect(missing).toEqual([]);
});

test("the checker actually sees the entry's calls and imports", () => {
	// A guard that reads nothing is worse than none: prove the scan found both.
	const { known, called } = names(readFileSync(ENTRY, "utf8"));
	expect(called.size).toBeGreaterThan(20);
	expect(known.has("classifyFocus")).toBe(true);
	expect(called.has("classifyFocus")).toBe(true);
	expect(called.has("createRestorer")).toBe(true);
});

test("a dropped import is what the checker catches", () => {
	// The real defect: `classifyFocus` was imported, then lost in a refactor.
	const source = readFileSync(ENTRY, "utf8").replace(/import \{ classifyFocus \}[^\n]*\n/, "");
	const { known, called } = names(source);
	expect(called.has("classifyFocus")).toBe(true);
	expect(known.has("classifyFocus")).toBe(false);
});
