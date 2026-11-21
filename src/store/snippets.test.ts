// Snippet store: disk round trip, 0600, unique names, caps and corrupt reads.
// Injected temp dir only — no user data, no network, no app launch.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "./paths.ts";
import {
	NAME_TOO_LONG,
	SNIPPET_NAME_LIMIT,
	SNIPPET_TEXT_LIMIT,
	TEXT_TOO_LONG,
	listSnippets,
	removeSnippet,
	saveSnippet,
	snippetsPath,
} from "./snippets.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-snippets-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("save/list/remove round trip through the 0600 file", () => {
	expect(saveSnippet("beta", "second", 2).list).toHaveLength(1);
	saveSnippet("alpha", "first", 1);
	expect(listSnippets()).toEqual([
		{ name: "alpha", text: "first", at: 1 },
		{ name: "beta", text: "second", at: 2 },
	]);
	expect(statSync(snippetsPath()).mode & 0o777).toBe(0o600);
	expect(JSON.parse(readFileSync(snippetsPath(), "utf8"))).toHaveLength(2);
	expect(removeSnippet("alpha")[0]?.name).toBe("beta");
	expect(listSnippets()).toEqual([{ name: "beta", text: "second", at: 2 }]);
});

test("a duplicate name replaces in place and reports it", () => {
	expect(saveSnippet("daily", "old", 1).replaced).toBe(false);
	const answer = saveSnippet("daily", "new", 2);
	expect(answer.replaced).toBe(true);
	expect(answer.list).toEqual([{ name: "daily", text: "new", at: 2 }]);
	removeSnippet("missing");
	expect(listSnippets()).toEqual([{ name: "daily", text: "new", at: 2 }]);
});

test("empty and over-cap inputs are refused before any write", () => {
	expect(() => saveSnippet("   ", "text")).toThrow("snippets.save needs a name");
	expect(() => saveSnippet("name", "")).toThrow("snippets.save needs text");
	expect(() => saveSnippet("n".repeat(SNIPPET_NAME_LIMIT + 1), "text")).toThrow(NAME_TOO_LONG);
	expect(() => saveSnippet("name", "x".repeat(SNIPPET_TEXT_LIMIT + 1))).toThrow(TEXT_TOO_LONG);
	expect(() => removeSnippet("")).toThrow("snippets.remove needs a name");
	expect(listSnippets()).toEqual([]);
});

test("a missing, corrupt or out-of-shape file reads as no snippets", () => {
	expect(listSnippets()).toEqual([]);
	writeFileSync(snippetsPath(), "not json", "utf8");
	expect(listSnippets()).toEqual([]);
	writeFileSync(snippetsPath(), JSON.stringify({ name: "x" }), "utf8");
	expect(listSnippets()).toEqual([]);
	writeFileSync(
		snippetsPath(),
		JSON.stringify([
			{ name: "ok", text: "kept", at: 1 },
			{ name: "ok", text: "duplicate", at: 2 },
			{ name: "bad", text: 9, at: 3 },
		]),
		"utf8",
	);
	expect(listSnippets()).toEqual([{ name: "ok", text: "kept", at: 1 }]);
});
