/**
 * Worktree removal. Safety lives in this module: an id is removable only when it
 * names a worktree the app knows, no session points at it, and git reports a
 * clean tree. Every refusal is one sentence, verbatim from the page contract.
 * Both git calls go through injectable runners, so no test ever spawns git.
 */
import { statSync } from "node:fs";
import { join } from "node:path";
import { git, type GitRun } from "../agent/git/git-run.ts";
import type { SessionMeta } from "../protocol.ts";
import { list as listSessions } from "./session.ts";

export type GitRunner = (root: string, args: string[]) => Promise<GitRun>;

export interface RemoveDeps {
  /** Session metas; the default reads the same store `session.list` uses. */
  sessions?: () => SessionMeta[];
  /** `git status --porcelain` runner. */
  status?: GitRunner;
  /** The remove runner; the only one that may see `worktree remove`. */
  runner?: GitRunner;
  /** The worktree allowlist; defaults to session paths plus a git worktree marker. */
  known?: (path: string) => boolean;
}

export interface RemoveAnswer {
  ok: true;
  worktree: string;
}

const UNKNOWN = "worktree.remove needs a known worktree";
const USED = "worktree.remove: sessions still use this worktree";
const DIRTY = "worktree.remove: worktree has uncommitted changes";
const FAILED = "worktree.remove: git worktree remove failed";

/** A linked git worktree has a `.git` file; a plain folder does not. */
function hasWorktreeMarker(path: string): boolean {
  try {
    return statSync(join(path, ".git")).isFile();
  } catch {
    return false;
  }
}

/**
 * Guard order is load-bearing. Unknown and in-use refuse before any git call;
 * a dirty tree refuses before the remove runner is touched. `git worktree
 * remove` is never given `--force`.
 */
export async function removeWorktree(id: unknown, deps: RemoveDeps = {}): Promise<RemoveAnswer> {
  const path = typeof id === "string" ? id.trim() : "";
  const sessions = (deps.sessions ?? listSessions)();
  const used = (worktree: string): boolean => sessions.some((session) => session.worktree === worktree);
  const known =
    deps.known ??
    ((worktree: string) => hasWorktreeMarker(worktree) || used(worktree));
  if (!path || !known(path)) throw new Error(UNKNOWN);
  if (used(path)) throw new Error(USED);

  const statusRunner: GitRunner = deps.status ?? ((root, args) => git(root, args));
  const status = await statusRunner(path, ["status", "--porcelain"]);
  if (status.reason || status.code !== 0) throw new Error(FAILED);
  if (status.stdout.trim()) throw new Error(DIRTY);

  const removeRunner: GitRunner = deps.runner ?? ((root, args) => git(root, args));
  const removed = await removeRunner(path, ["worktree", "remove", path]);
  if (removed.reason || removed.code !== 0) throw new Error(FAILED);
  return { ok: true, worktree: path };
}
