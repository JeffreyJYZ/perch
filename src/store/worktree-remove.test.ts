import { expect, test } from "bun:test";
import type { GitRun } from "../agent/git/git-run.ts";
import type { SessionMeta } from "../protocol.ts";
import { removeWorktree, type GitRunner } from "./worktree-remove.ts";

const CLEAN: GitRun = { stdout: "", stderr: "", code: 0 };
const UNKNOWN = "worktree.remove needs a known worktree";
const USED = "worktree.remove: sessions still use this worktree";
const DIRTY = "worktree.remove: worktree has uncommitted changes";
const FAILED = "worktree.remove: git worktree remove failed";

async function messageOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function session(id: string, worktree: string): SessionMeta {
  return { id, title: id, worktree, model: "", createdAt: 1, updatedAt: 1 };
}

interface Harness {
  statusCalls: string[][];
  removeCalls: string[][];
  deps: {
    sessions: () => SessionMeta[];
    known: () => boolean;
    status: GitRunner;
    runner: GitRunner;
  };
}

function harness(options: { dirty?: boolean; failRemove?: boolean; sessions?: SessionMeta[] } = {}): Harness {
  const statusCalls: string[][] = [];
  const removeCalls: string[][] = [];
  return {
    statusCalls,
    removeCalls,
    deps: {
      sessions: () => options.sessions ?? [],
      known: () => true,
      status: async (root, args) => {
        statusCalls.push([root, ...args]);
        return options.dirty ? { stdout: " M tracked.txt\n", stderr: "", code: 0 } : CLEAN;
      },
      runner: async (root, args) => {
        removeCalls.push([root, ...args]);
        return options.failRemove ? { stdout: "", stderr: "fatal", code: 1 } : CLEAN;
      },
    },
  };
}

test("a dirty worktree refuses before the remove runner is called", async () => {
  const h = harness({ dirty: true });
  await expect(removeWorktree("/repo/wave", h.deps)).rejects.toThrow(DIRTY);
  expect(h.statusCalls).toEqual([["/repo/wave", "status", "--porcelain"]]);
  expect(h.removeCalls).toHaveLength(0);
});

test("a worktree with a session refuses before any git call", async () => {
  const h = harness({ sessions: [session("s1", "/repo/wave")] });
  await expect(removeWorktree("/repo/wave", h.deps)).rejects.toThrow(USED);
  expect(h.statusCalls).toHaveLength(0);
  expect(h.removeCalls).toHaveLength(0);
});

test("a clean unused worktree calls the runner once with no --force", async () => {
  const h = harness();
  expect(await removeWorktree("/repo/wave", h.deps)).toEqual({ ok: true, worktree: "/repo/wave" });
  expect(h.removeCalls).toEqual([["/repo/wave", "worktree", "remove", "/repo/wave"]]);
  expect(h.removeCalls.flat()).not.toContain("--force");
});

test("a failed runner refusal is verbatim", async () => {
  const h = harness({ failRemove: true });
  expect(await messageOf(removeWorktree("/repo/wave", h.deps))).toBe(FAILED);
});

test("an unknown path refuses before any git call", async () => {
  const h = harness();
  h.deps.known = () => false;
  await expect(removeWorktree("/repo/missing", h.deps)).rejects.toThrow(UNKNOWN);
  await expect(removeWorktree("", h.deps)).rejects.toThrow(UNKNOWN);
  expect(h.statusCalls).toHaveLength(0);
  expect(h.removeCalls).toHaveLength(0);
});

test("a status failure refuses with the same one sentence", async () => {
  const h = harness();
  h.deps.status = async (root, args) => {
    h.statusCalls.push([root, ...args]);
    return { stdout: "", stderr: "fatal", code: 128 };
  };
  await expect(removeWorktree("/repo/wave", h.deps)).rejects.toThrow(FAILED);
  expect(h.removeCalls).toHaveLength(0);
});
