// Next project: walk the distinct worktrees in rail order (most recent session
// first), then open the newest session of the next one, wrapping. One open path
// only — ctx.command("session.select") is the same router the rail uses.

export function distinctWorktrees(sessions) {
  const out = [];
  const seen = new Set();
  for (const session of Array.isArray(sessions) ? sessions : []) {
    const worktree = session?.worktree;
    if (typeof worktree !== "string" || worktree === "" || seen.has(worktree)) continue;
    seen.add(worktree);
    out.push(worktree);
  }
  return out;
}

export function nextProjectId(sessions, activeId) {
  const list = Array.isArray(sessions) ? sessions : [];
  const worktrees = distinctWorktrees(list);
  if (worktrees.length < 2) return undefined; // one worktree: no command
  const active = list.find((session) => session?.id === activeId);
  const at = active ? worktrees.indexOf(active.worktree) : -1; // from home, start at the first
  const next = worktrees[(at + 1) % worktrees.length] ?? worktrees[0];
  const target = list.find((session) => session?.worktree === next);
  return target?.id ?? undefined;
}

/** The shared action: the palette row and the chord both call this function. */
export function nextProject(ctx) {
  const id = nextProjectId(ctx?.state?.get?.("sessions"), ctx?.state?.get?.("activeId"));
  if (!id) return null;
  ctx?.command?.("session.select", { id });
  return id;
}
