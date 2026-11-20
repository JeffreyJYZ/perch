// The goal lives in the session's meta file: a reload reads it, clear removes it.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, sessionMetaPath, setDataDir } from "./paths.ts";
import { create } from "./session.ts";
import { clear, get, set } from "./goal.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-goal-test-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const onDisk = (id: string): Record<string, unknown> =>
	JSON.parse(readFileSync(sessionMetaPath(id), "utf8")) as Record<string, unknown>;

test("set writes a trimmed goal into the session meta and get reads it back", () => {
	const id = create("/work", "chat").id;
	expect(get(id)).toBeUndefined();
	expect(set(id, "  ship the thing  ")).toBe("ship the thing");
	expect(get(id)).toBe("ship the thing");
	expect(onDisk(id).goal).toBe("ship the thing");
});

test("clear removes the key from the meta file rather than storing an empty string", () => {
	const id = create("/work", "chat").id;
	set(id, "remember this");
	expect(onDisk(id)).toHaveProperty("goal");
	clear(id);
	expect(get(id)).toBeUndefined();
	expect(onDisk(id)).not.toHaveProperty("goal");
});

test("a session with no goal or an unknown session reads as no goal", () => {
	const id = create("/work", "chat").id;
	expect(get(id)).toBeUndefined();
	expect(get("never-created")).toBeUndefined();
});
