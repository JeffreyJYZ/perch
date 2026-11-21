/**
 * The worktree page commands. `recent` moves here from extra.ts so the wire
 * through for `remove` keeps that file under the 200-line cap; `remove` is the
 * guarded delete and holds no git logic of its own.
 */
import type { RemoveDeps } from "../store/worktree-remove.ts";
import { removeWorktree } from "../store/worktree-remove.ts";
import { list as listSessions } from "../store/session.ts";

export interface RecentEntry {
  worktree: string;
  title: string;
  at: number;
}

/** Newest session first, one entry per worktree, capped at eight. */
export function worktreeRecent(): { ok: true; entries: RecentEntry[] } {
  const seen = new Set<string>();
  const entries: RecentEntry[] = [];
  for (const session of listSessions()) {
    if (!session.worktree || seen.has(session.worktree)) continue;
    seen.add(session.worktree);
    entries.push({ worktree: session.worktree, title: session.title, at: session.updatedAt });
    if (entries.length === 8) break;
  }
  return { ok: true, entries };
}

/** The id is the worktree path; safety and refusals live in the store. */
export function worktreeRemoveCommand(id: unknown, deps?: RemoveDeps) {
  return removeWorktree(id, deps);
}
