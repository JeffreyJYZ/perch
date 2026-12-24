// Pure data for the Projects chip: saved-name normalization and the one-row-per-
// worktree grouping. No DOM, no bridge, so it stays cheap to test and reuse.

import { folderName } from "./sidebar-groups.js";

const COLORS = ["blue", "green", "amber"];

export function normalizeProjects(map) {
	const out = {};
	for (const [worktree, value] of Object.entries(map && typeof map === "object" ? map : {})) {
		const raw = value && typeof value === "object" ? value : {};
		const entry = {};
		if (typeof raw.name === "string" && raw.name.trim()) entry.name = raw.name.trim();
		if (COLORS.includes(raw.color)) entry.color = raw.color;
		if (Object.keys(entry).length) out[worktree] = entry;
	}
	return out;
}

/** One row per worktree, newest first, with its saved name and dot. */
export function projectRows(sessions = [], projects = {}) {
	const byKey = new Map();
	for (const session of sessions) {
		const worktree = typeof session.worktree === "string" ? session.worktree : "";
		let row = byKey.get(worktree);
		if (!row) {
			const entry = projects[worktree] ?? {};
			const name =
				typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : folderName(worktree);
			row = {
				worktree,
				name,
				color: COLORS.includes(entry.color) ? entry.color : null,
				count: 0,
				recent: 0,
			};
			byKey.set(worktree, row);
		}
		row.count += 1;
		const at = Number(session.updatedAt ?? session.createdAt);
		row.recent = Math.max(row.recent, Number.isFinite(at) ? at : 0);
	}
	return [...byKey.values()].sort((a, b) => b.recent - a.recent);
}
