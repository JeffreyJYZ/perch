// Session archive lives in localStorage, scoped to this app instance (one
// worktree per window, so each worktree keeps its own set). Keyed by session id,
// capped by ARCHIVE_CAP, pruned when a session leaves the list. A malformed
// stored value yields no archive, never phantoms. Mirrors sidebar-pins.js.

export const ARCHIVE_CAP = 100;
const KEY = "perch.archive.v1";
export const ARCHIVE_OPEN_NOTE = "Opening an archived session restores it to the list.";

function ls() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

export function readArchive() {
	let raw;
	try {
		raw = ls()?.getItem(KEY);
	} catch {
		return [];
	}
	if (!raw) return [];
	let value;
	try {
		value = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(value)) return [];
	const out = [];
	for (const id of value) {
		if (typeof id !== "string" || !id || out.includes(id)) continue;
		out.push(id);
		if (out.length === ARCHIVE_CAP) break;
	}
	return out;
}

function write(ids) {
	try {
		ls()?.setItem(KEY, JSON.stringify(ids.slice(0, ARCHIVE_CAP)));
	} catch {
		// Private mode or a full quota: archive stays in memory for this session.
	}
}

export function toggleArchive(ids, id) {
	const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
	write(next);
	return next;
}

export function pruneArchive(ids, sessions) {
	const live = new Set(sessions.map((s) => s.id));
	const next = ids.filter((id) => live.has(id));
	if (next.length !== ids.length) write(next);
	return next;
}

/** Pure: drop archived rows, keep input order (session.list, newest-first). */
export function visibleArchive(sessions, ids) {
	const set = new Set(ids);
	return sessions.filter((s) => !set.has(s.id));
}

/** Pure: the Archived chip's inverse filter, same order. */
export function archivedOnly(sessions, ids) {
	const set = new Set(ids);
	return sessions.filter((s) => set.has(s.id));
}

export function archiveButton(session, archived, onToggle, label) {
	const btn = document.createElement("button");
	btn.type = "button";
	btn.className = "session-archive";
	btn.textContent = archived ? "Unarchive" : "Archive";
	btn.setAttribute("aria-label", (archived ? "Unarchive " : "Archive ") + label);
	btn.addEventListener("click", (ev) => {
		ev?.stopPropagation?.();
		onToggle(session.id);
	});
	return btn;
}

/** Owns archive ids, the Archived chip and the row action. `render` runs after each mutation. */
export function mountArchive(container, render, note) {
	let ids = readArchive();
	let only = false;
	const chip = document.createElement("button");
	chip.type = "button";
	chip.className = "session-archive-chip";
	chip.textContent = "Archived";
	chip.setAttribute("aria-pressed", "false");
	chip.addEventListener("click", () => {
		only = !only;
		chip.setAttribute("aria-pressed", String(only));
		chip.classList.toggle("is-selected", only);
		render();
	});
	container.append(chip);

	return {
		ids: () => ids,
		isArchived: (id) => ids.includes(id),
		apply(sessions, full = sessions) {
			ids = pruneArchive(ids, full); // prune against the whole list, not a chip-filtered one
			return only ? archivedOnly(sessions, ids) : visibleArchive(sessions, ids);
		},
		button(session, label) {
			return archiveButton(session, ids.includes(session.id), (id) => {
				ids = toggleArchive(ids, id);
				render();
			}, label);
		},
		onOpen(id) {
			if (!ids.includes(id)) return false;
			ids = ids.filter((x) => x !== id);
			write(ids);
			if (note) note.textContent = ARCHIVE_OPEN_NOTE;
			render();
			return true;
		},
	};
}
