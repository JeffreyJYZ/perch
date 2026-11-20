// Project grouping for the session rail. One worktree keeps today's flat list;
// two or more fold under native <details>/<summary> with a count per group.
// The filter runs first, so it crosses groups and a group with no match vanishes.

import { noMatch, visible } from "./sidebar-search.js";

function worktreeOf(session) {
	return typeof session.worktree === "string" ? session.worktree : "";
}

function folderName(worktree) {
	if (!worktree) return "Other";
	const parts = worktree.replace(/[\\/]+$/, "").split(/[\\/]/);
	return parts[parts.length - 1] || "Other";
}

function recency(session) {
	const value = Number(session.updatedAt ?? session.createdAt);
	return Number.isFinite(value) ? value : 0;
}

function collect(sessions) {
	const groups = [];
	const byKey = new Map();
	for (const session of sessions) {
		const key = worktreeOf(session);
		let group = byKey.get(key);
		if (!group) {
			group = { key, name: folderName(key), rows: [], recent: 0, order: groups.length };
			byKey.set(key, group);
			groups.push(group);
		}
		group.rows.push(session);
		group.recent = Math.max(group.recent, recency(session));
	}
	// session.list is newest-first, but sort explicitly so a group leads by its
	// most recent session even when a caller hands us a different order.
	groups.sort((a, b) => b.recent - a.recent || a.order - b.order);
	return groups;
}

export function drawGroups(list, input, sessions, active, row, openState) {
	list.replaceChildren();
	const { typed, query, rows } = visible(input, sessions);
	if (!rows.length) {
		if (query) list.append(noMatch(typed));
		return;
	}

	// Flat or grouped belongs to the whole list, not the filtered slice: typing
	// must not make the headers jump in and out.
	if (new Set(sessions.map(worktreeOf)).size < 2) {
		for (const s of rows) list.append(row(s, s.id === active));
		return;
	}

	for (const group of collect(rows)) {
		const item = document.createElement("li");
		item.className = "session-group";

		const details = document.createElement("details");
		details.className = "worktree-group";
		const remembered = openState?.get(group.key);
		details.open = remembered === undefined ? true : remembered;
		details.addEventListener("toggle", () => {
			openState?.set(group.key, details.open);
		});

		const summary = document.createElement("summary");
		summary.className = "worktree-summary";
		const name = document.createElement("span");
		name.className = "worktree-name";
		name.textContent = group.name.toUpperCase();
		const count = document.createElement("span");
		count.className = "worktree-count";
		count.textContent = String(group.rows.length);
		count.setAttribute("aria-label", `${group.rows.length} session${group.rows.length === 1 ? "" : "s"}`);
		summary.append(name, count);

		const rowsList = document.createElement("ul");
		rowsList.className = "worktree-rows";
		for (const s of group.rows) rowsList.append(row(s, s.id === active));

		details.append(summary, rowsList);
		item.append(details);
		list.append(item);
	}
}
