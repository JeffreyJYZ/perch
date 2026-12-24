// Per-session comment files: atomic writes, one file per session, corrupt reads empty.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "./paths.ts";
import {
	addComment,
	listComments,
	readComments,
	removeComment,
	reviewPath,
} from "./review-comments.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-comments-test-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("each session owns one review/<session>.json keyed by file path", () => {
	addComment("s1", "a.ts", "first", 100);
	addComment("s1", "b.ts", "other", 200);
	addComment("s2", "a.ts", "elsewhere", 300);
	expect(reviewPath("s1")).toBe(join(dir, "review", "s1.json"));
	expect(JSON.parse(readFileSync(reviewPath("s1"), "utf8"))).toEqual({
		"a.ts": [{ text: "first", at: 100 }],
		"b.ts": [{ text: "other", at: 200 }],
	});
	expect(readComments("s2")).toEqual({ "a.ts": [{ text: "elsewhere", at: 300 }] });
});

test("two adds return two and a reopen lists them back", () => {
	const first = addComment("s1", "a.ts", "one", 10);
	const second = addComment("s1", "a.ts", "two", 20);
	expect(first).toEqual([{ text: "one", at: 10 }]);
	expect(second).toHaveLength(2);
	expect(second[1]).toEqual({ text: "two", at: 20 });
	// A fresh read stands in for reopening the pane.
	expect(listComments("s1", "a.ts")).toEqual(second);
	expect(listComments("s1", "missing.ts")).toEqual([]);
});

test("remove deletes exactly one comment and drops an emptied path", () => {
	addComment("s1", "a.ts", "one", 10);
	addComment("s1", "a.ts", "two", 20);
	const left = removeComment("s1", "a.ts", 10);
	expect(left).toEqual([{ text: "two", at: 20 }]);
	expect(removeComment("s1", "a.ts", 20)).toEqual([]);
	expect(readComments("s1")).toEqual({});
});

test("a corrupt or wrong-shaped file reads as no comments", () => {
	mkdirSync(join(dir, "review"), { recursive: true });
	writeFileSync(reviewPath("s1"), "{ not json", "utf8");
	expect(readComments("s1")).toEqual({});
	writeFileSync(reviewPath("s1"), '{"a.ts": [1, {"text": 5, "at": "x"}, {"text": "ok", "at": 2}]}', "utf8");
	expect(readComments("s1")).toEqual({ "a.ts": [{ text: "ok", at: 2 }] });
	writeFileSync(reviewPath("s1"), "[1,2,3]", "utf8");
	expect(readComments("s1")).toEqual({});
});
