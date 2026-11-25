// Page half of deep links and the multi-window menu row. Every action arrives on
// ctx.command — the same ui-state channel the menus use — never a second bridge path.
export function bootTarget(search) {
	const params = new URLSearchParams(search ?? "");
	return { session: params.get("session"), worktree: params.get("worktree") };
}

export async function openInWorktree(worktree, { invoke, refreshSessions, openSession, title }) {
	const args = { worktree };
	if (typeof title === "string" && title.trim()) args.title = title.trim();
	const meta = await invoke("session.new", args);
	if (!meta?.id) return;
	await refreshSessions();
	await openSession(meta.id);
}

/** Keep the normal sessionStorage choice for a plain launch; a query wins over it. */
export async function applyBoot({ search, sessions, activeKey, invoke, refreshSessions, openSession }) {
	const target = bootTarget(search);
	if (target.session) return void (await openSession(target.session));
	if (target.worktree)
		return void (await openInWorktree(target.worktree, { invoke, refreshSessions, openSession }));
	let wanted = null;
	try {
		wanted = sessionStorage.getItem(activeKey);
	} catch {
		// Storage is a convenience, not a requirement.
	}
	const first = wanted && sessions?.some((session) => session.id === wanted) ? wanted : sessions?.[0]?.id;
	// No sessions: the onboarding panel owns that state, not a transcript note.
	if (first) await openSession(first);
}

/**
 * The menu parks `window.create` here; the page owns the plugin call because only
 * the page's document carries the window grant. A worktree payload skips the folder
 * picker that the plain New Session row needs.
 */
export function wrapRouter(router, { crust, invoke, refreshSessions, openSession }) {
	return (name, payload = {}) => {
		if (name === "window.create" && payload?.url)
			return crust.invoke("window", "create", payload);
		if (name === "session.new" && payload?.worktree)
			return openInWorktree(payload.worktree, { invoke, refreshSessions, openSession, title: payload.title });
		return router(name, payload);
	};
}
