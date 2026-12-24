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

const ENTRY = new URL("./cells.ts", import.meta.url);

/** The geometry audit owns its own entry and one boot module; both must type-check at runtime. */
const AUDIT_ENTRIES = [
	new URL("../geometry-audit.ts", import.meta.url),
	new URL("../geometry-audit/surface-run.ts", import.meta.url),
];

/** Non-entry capture modules the entries call; a dropped import there also fails at run time. */
const CAPTURE_MODULES = [
	new URL("./cells-core.ts", import.meta.url),
	new URL("./restore-boot.ts", import.meta.url),
];

/** Globals the entry may call without importing them. */
const GLOBALS = new Set([
	"Bun", "Buffer", "Date", "Error", "JSON", "Map", "Math", "Number", "Object", "Promise", "Set",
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
	// Regex literals: a `(` inside one (e.g. /evidence dir (.+)/) is not a call.
	return out.replace(
		/(^|[=(,:[!&|?{;]|\breturn)\s*\/((?:\\.|\[(?:\\.|[^\]])*\]|[^\/\n\\])+)\/[dgimsuy]*/g,
		(match, lead: string, body: string) => `${lead}/${blank(body)}/`,
	);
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
		/(?:^|\n)\s*(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class|type|interface)\s+([A-Za-z_$][\w$]*)/g,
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
	// Typed parameters of a function declaration, e.g. `function f(restore: () => void)`.
	for (const [, list] of body.matchAll(/\bfunction\s+[A-Za-z_$][\w$]*\s*\(([^()]*)\)/g)) {
		for (const item of String(list).split(",")) {
			const name = item.trim().replace(/[:=].*$/, "").trim();
			if (/^[A-Za-z_$][\w$]*$/.test(name)) known.add(name);
		}
	}
	// Locals bound by a function or arrow parameter, e.g. `new Promise((resolve) => …)`.
	for (const [, list] of body.matchAll(/\(([^()]*)\)\s*=>/g)) {
		for (const item of String(list).split(",")) {
			const name = item.trim().replace(/[?=:].*$/, "").trim();
			if (/^[A-Za-z_$][\w$]*$/.test(name)) known.add(name);
		}
	}
	for (const [, name] of body.matchAll(/\b([A-Za-z_$][\w$]*)\s*=>/g)) known.add(String(name));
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

test("every identifier the capture modules call is imported, declared, or a global", () => {
	for (const module of CAPTURE_MODULES) {
		const { known, called } = names(readFileSync(module, "utf8"));
		const missing = [...called].filter((name) => !known.has(name) && !GLOBALS.has(name));
		expect(missing).toEqual([]);
	}
});

test("every identifier the geometry audit's entries call is imported, declared, or a global", () => {
	for (const entry of AUDIT_ENTRIES) {
		const { known, called } = names(readFileSync(entry, "utf8"));
		const missing = [...called].filter((name) => !known.has(name) && !GLOBALS.has(name));
		expect(missing).toEqual([]);
	}
});

test("the named ready failure is shared by the page seam and the cell waiter", () => {
	const seam = readFileSync(new URL("../../public/ui/capture-action.js", import.meta.url), "utf8");
	const waiter = readFileSync(CAPTURE_MODULES[0]!, "utf8");
	expect(seam).toContain("export const READY_MISSING");
	expect(waiter).toContain("READY_MISSING");
});

test("the audit entry checker sees the new reap call and its import", () => {
	const { known, called } = names(readFileSync(AUDIT_ENTRIES[1]!, "utf8"));
	expect(known.has("reapBeforeSurface")).toBe(true);
	expect(called.has("reapBeforeSurface")).toBe(true);
});

test("the checker actually sees the entry's calls and imports", () => {
	// A guard that reads nothing is worse than none: prove the scan found both.
	const { known, called } = names(readFileSync(ENTRY, "utf8"));
	expect(called.size).toBeGreaterThan(2);
	expect(known.has("runBatch")).toBe(true);
	expect(called.has("runBatch")).toBe(true);
});

test("a dropped import is what the checker catches", () => {
	// The real defect: an import was lost in a refactor.
	const source = readFileSync(ENTRY, "utf8").replace(/import \{ runBatch \}[^\n]*\n/, "");
	const { known, called } = names(source);
	expect(called.has("runBatch")).toBe(true);
	expect(known.has("landRow")).toBe(false);
});
