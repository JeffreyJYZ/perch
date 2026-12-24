// The goal lives in the session's meta file as { text, paused }; a reload reads
// it, clear removes it, and an older plain string reads as an unpaused goal.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, sessionMetaPath, setDataDir } from "./paths.ts";
import { readMeta, writeMeta } from "./session-files.ts";
import { create } from "./session.ts";
import { clear, get, pause, set } from "./goal.ts";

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

test("set writes a trimmed unpaused goal into the meta and get reads it back", () => {
	const id = create("/work", "chat").id;
	expect(get(id)).toBeUndefined();
	expect(set(id, "  ship the thing  ")).toEqual({ text: "ship the thing", paused: false });
	expect(get(id)).toEqual({ text: "ship the thing", paused: false });
	expect(onDisk(id).goal).toEqual({ text: "ship the thing", paused: false });
});

test("clear removes the key from the meta file rather than storing an empty goal", () => {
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

test("pause flips the stored flag, set clears it, and a missing goal stays missing", () => {
	const id = create("/work", "chat").id;
	set(id, "durable aim");
	expect(pause(id, true)).toEqual({ text: "durable aim", paused: true });
	expect(get(id)).toEqual({ text: "durable aim", paused: true });
	expect(onDisk(id).goal).toEqual({ text: "durable aim", paused: true });
	expect(set(id, "new aim")).toEqual({ text: "new aim", paused: false });
	expect(get(id)).toEqual({ text: "new aim", paused: false });
	expect(pause(id, false)).toEqual({ text: "new aim", paused: false });
	clear(id);
	expect(pause(id, true)).toBeUndefined();
});

test("an old string goal reads unpaused and pause upgrades it in place", () => {
	const id = create("/work", "chat").id;
	const stored = readMeta(id) as unknown as Record<string, unknown>;
	stored.goal = "legacy text";
	writeMeta(stored as never);
	expect(get(id)).toEqual({ text: "legacy text", paused: false });
	expect(pause(id, true)).toEqual({ text: "legacy text", paused: true });
	expect(onDisk(id).goal).toEqual({ text: "legacy text", paused: true });
});
