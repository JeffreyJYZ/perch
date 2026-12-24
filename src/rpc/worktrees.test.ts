import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { extraCommands } from "./extra.ts";
import { worktreeRecent, worktreeRemoveCommand } from "./worktrees.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "perch-remove-"));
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

test("worktree.remove is in the command contract and reaches the handler", () => {
  expect(COMMANDS).toContain("worktree.remove");
  const all = handlers();
  expect(typeof all["worktree.remove"]).toBe("function");
  expect(typeof all["worktree.recent"]).toBe("function");
});

test("the wire-through passes the id to the guarded remove and surfaces its refusal", async () => {
  const all = handlers();
  await expect(all["worktree.remove"]({ id: "/definitely/unknown/worktree" })).rejects.toThrow(
    "worktree.remove needs a known worktree",
  );
});

test("the moved recent handler still answers an empty list", () => {
  expect(worktreeRecent()).toEqual({ ok: true, entries: [] });
  expect(typeof worktreeRemoveCommand).toBe("function");
});
