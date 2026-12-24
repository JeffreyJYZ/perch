/** files.search reuses the shared ignore-aware walker; it never walks a second way. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import * as sessions from "../store/session.ts";
import { filesSearch, SEARCH_CAP } from "./files.ts";

let data: string;
let worktree: string;
let id: string;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-search-data-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-search-wt-"));
	setDataDir(data);
	mkdirSync(join(worktree, "src"));
	writeFileSync(join(worktree, "src", "Alpha.ts"), "");
	writeFileSync(join(worktree, "src", "beta.ts"), "");
	writeFileSync(join(worktree, "README.md"), "");
	mkdirSync(join(worktree, "node_modules"));
	writeFileSync(join(worktree, "node_modules", "alpha-hidden.ts"), "");
	id = sessions.create(worktree, "search").id;
});

afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
	rmSync(worktree, { recursive: true, force: true });
});

test("search is a page command and matches the relative path case-insensitively", () => {
	expect(COMMANDS).toContain("files.search");
	expect(filesSearch({ id, query: "ALPHA" })).toEqual({ ok: true, paths: ["src/Alpha.ts"] });
	expect(filesSearch({ id, query: "readme" })).toEqual({ ok: true, paths: ["README.md"] });
});

test("ignored directories are absent from the walk", () => {
	const answer = filesSearch({ id, query: "hidden" }) as { paths: string[] };
	expect(answer.paths).toEqual([]);
});

test("results are capped at 20 even when the caller asks for more", () => {
	for (let index = 0; index < SEARCH_CAP + 5; index++) {
		writeFileSync(join(worktree, "src", `cap-${index}.ts`), "");
	}
	const answer = filesSearch({ id, query: "cap-", limit: 999 }) as { paths: string[] };
	expect(answer.paths).toHaveLength(SEARCH_CAP);
});

test("a missing session refuses with a named sentence", () => {
	expect(filesSearch({ id: "missing", query: "a" })).toEqual({
		ok: false,
		reason: 'session "missing" not found',
	});
});
