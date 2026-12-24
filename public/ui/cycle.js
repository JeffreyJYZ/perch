// Next project: walk the distinct worktrees in rail order (most recent session
// first), then open the newest session of the next one, wrapping. One open path
// only, ctx.command("session.select") is the same router the rail uses.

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

export function nextProjectId(sessions, activeId, direction = 1) {
  const list = Array.isArray(sessions) ? sessions : [];
  const worktrees = distinctWorktrees(list);
  if (worktrees.length < 2) return undefined; // one worktree: no command
  const active = list.find((session) => session?.id === activeId);
  const at = active ? worktrees.indexOf(active.worktree) : -1; // from home, start at the first
  const step = direction >= 0 ? 1 : -1;
  const base = at < 0 ? (step > 0 ? -1 : 0) : at;
  const next = worktrees[(((base + step) % worktrees.length) + worktrees.length) % worktrees.length];
  const target = list.find((session) => session?.worktree === next);
  return target?.id ?? undefined;
}

/** The shared action: the palette row, the chord and the Go rows all call this function. */
export function nextProject(ctx, direction = 1) {
  const id = nextProjectId(ctx?.state?.get?.("sessions"), ctx?.state?.get?.("activeId"), direction);
  if (!id) return null;
  ctx?.command?.("session.select", { id });
  return id;
}
