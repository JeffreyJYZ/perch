import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SessionMeta } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { writeMeta } from "../store/session-files.ts";
import { extraCommands } from "./extra.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "perch-recent-"));
  setDataDir(dir);
});
afterEach(() => {
  resetDataDir();
  rmSync(dir, { recursive: true, force: true });
});

function handlers() {
  return extraCommands(
    { running: () => false, queueItems: () => [] } as never,
    () => ({ baseUrl: "", apiKey: "", model: "" }),
    { reconcile: async () => {} } as never,
  );
}

function meta(id: string, worktree: string, createdAt: number, updatedAt = createdAt): SessionMeta {
  return { id, title: `title-${id}`, worktree, model: "", createdAt, updatedAt };
}

type Recent = { ok: boolean; entries: { worktree: string; title: string; at: number }[] };
const recent = (): Recent => handlers()["worktree.recent"]({}) as Recent;

test("lists each worktree once, newest session first, capped at eight", () => {
  for (let i = 0; i < 9; i += 1) writeMeta(meta(`s${i}`, `/w/${i}`, 1000 - i));
  writeMeta(meta("older", "/w/0", 1));
  const answer = recent();
  expect(answer.ok).toBe(true);
  expect(answer.entries).toHaveLength(8);
  expect(answer.entries.map((entry) => entry.worktree)).toEqual(
    Array.from({ length: 8 }, (_, i) => `/w/${i}`),
  );
  expect(answer.entries[0]).toEqual({ worktree: "/w/0", title: "title-s0", at: 1000 });
});

test("at is the last activity, not the creation time", () => {
  writeMeta(meta("one", "/a", 100, 900));
  const [entry] = recent().entries;
  expect(entry.at).toBe(900);
  expect(entry.title).toBe("title-one");
});

test("sessions without a worktree are skipped and an empty store answers an empty list", () => {
  expect(recent()).toEqual({ ok: true, entries: [] });
  writeMeta(meta("none", "", 10));
  expect(recent().entries).toEqual([]);
});
