// Project store: injected temp dir, real session metas, no OS paths touched.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "./paths.ts";
import { list as listProjects, projectsPath, save } from "./projects.ts";
import { create as createSession } from "./session.ts";

let dir: string;
const worktree = "/repo/alpha";

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-projects-test-"));
	setDataDir(dir);
	createSession(worktree, "Alpha");
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("an unknown or empty worktree refuses with one sentence and writes nothing", () => {
	expect(() => save({ worktree: "/repo/other", name: "Other" })).toThrow(
		"projects.save needs a known worktree",
	);
	expect(() => save({ worktree: "", name: "Empty" })).toThrow(
		"projects.save needs a known worktree",
	);
	expect(() => save({})).toThrow("projects.save needs a known worktree");
	expect(listProjects()).toEqual({});
});

test("save writes the { worktree: { name, color } } shape beside settings atomically", () => {
	const result = save({ worktree, name: "  My project  ", color: "green" });
	expect(result).toEqual({ [worktree]: { name: "My project", color: "green" } });
	expect(projectsPath()).toBe(join(dir, "projects.json"));
	expect(JSON.parse(readFileSync(projectsPath(), "utf8"))).toEqual(result);
	expect(listProjects()).toEqual(result);
});

test("clearing a name drops the key, so the rail falls back to the folder basename", () => {
	save({ worktree, name: "Saved name", color: "amber" });
	const cleared = save({ worktree, name: "" });
	expect(cleared[worktree]).toEqual({ color: "amber" });
	expect(cleared[worktree].name).toBeUndefined();
	expect(listProjects()[worktree].name).toBeUndefined();
});

test("an unknown colour token clears the dot without disturbing the name", () => {
	save({ worktree, name: "Kept", color: "blue" });
	expect(save({ worktree, color: "pink" })[worktree]).toEqual({ name: "Kept" });
});

test("clearing both fields removes the record, leaving an empty map", () => {
	save({ worktree, name: "Once", color: "blue" });
	expect(save({ worktree, name: "", color: "" })).toEqual({});
	expect(listProjects()).toEqual({});
});

test("a corrupt file reads as empty and a later save replaces it", () => {
	writeFileSync(projectsPath(), "{not json", "utf8");
	expect(listProjects()).toEqual({});
	expect(save({ worktree, name: "Fresh" })).toEqual({ [worktree]: { name: "Fresh" } });
});

test("a non-object file entry is ignored on read", () => {
	writeFileSync(projectsPath(), JSON.stringify({ [worktree]: 7, other: null }), "utf8");
	expect(listProjects()).toEqual({});
});
