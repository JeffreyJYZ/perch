// Import lane: export → import round-trip, exact refusals, and an untouched source.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportSession } from "./export.ts";
import { importSession } from "./import.ts";
import { resetDataDir, setDataDir } from "./paths.ts";
import { append, create, list, open } from "./session.ts";

let data: string;
let sourceId: string;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-import-test-"));
	setDataDir(data);
	sourceId = create("/work", "source").id;
	append(sourceId, { seq: 0, at: 1000, type: "item", item: { kind: "user", text: "first item text" } });
	append(sourceId, { seq: 0, at: 2000, type: "item", item: { kind: "assistant", text: "reply" } });
	append(sourceId, { seq: 0, at: 3000, type: "note", text: "a note" });
});

afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

test("export → import round-trips the item count and the first item's text", () => {
	const { path } = exportSession(sourceId, "json");
	const before = open(sourceId);
	const result = importSession(path);
	expect(result.ok).toBe(true);
	expect(result.id).not.toBe(sourceId); // a fresh id, never an overwrite
	const after = open(result.id);
	expect(after.items.length).toBe(before.items.length);
	expect(after.items[0]).toEqual(before.items[0]);
	expect((after.items[0] as { text: string }).text).toBe("first item text");
});

test("the export file stays byte-identical after import", () => {
	const { path } = exportSession(sourceId, "json");
	const bytes = readFileSync(path);
	importSession(path);
	expect(readFileSync(path).equals(bytes)).toBe(true);
});

test("a text file refuses with the named sentence and writes no session", () => {
	const path = join(data, "note.txt");
	writeFileSync(path, "just some words, not json");
	expect(() => importSession(path)).toThrow(`"${path}" is not a perch session export`);
	expect(list().length).toBe(1); // validation happens before any write
});

test("an export with zero events refuses, array or wrapped", () => {
	const bare = join(data, "bare.json");
	writeFileSync(bare, "[]");
	expect(() => importSession(bare)).toThrow(`"${bare}" holds no events`);
	const wrapped = join(data, "wrapped.json");
	writeFileSync(wrapped, JSON.stringify({ events: [], meta: { title: "empty" } }));
	expect(() => importSession(wrapped)).toThrow(`"${wrapped}" holds no events`);
});

test("a missing path, a directory and an empty argument refuse exactly", () => {
	expect(() => importSession("")).toThrow("session.import needs a path");
	const dir = join(data, "a-directory");
	mkdirSync(dir);
	expect(() => importSession(dir)).toThrow(`"${dir}" is not a file`);
	expect(() => importSession(join(data, "gone.json"))).toThrow("is not a file");
});

test("a wrapped export's meta title becomes the new session title", () => {
	const { path } = exportSession(sourceId, "json");
	const events = JSON.parse(readFileSync(path, "utf8"));
	const wrapped = join(data, "titled.json");
	writeFileSync(wrapped, JSON.stringify({ events, meta: { title: "Wrapped title" } }));
	const result = importSession(wrapped);
	expect(open(result.id).meta.title).toBe("Wrapped title");
});
