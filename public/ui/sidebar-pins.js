// Session pins live in localStorage, scoped to this app instance (one worktree
// per window). Keyed by session id, capped by PINS_CAP, pruned when a session
// leaves the list. A malformed stored value yields no pins, never phantoms.

export const PINS_CAP = 50;
const KEY = "perch.pins.v1";

function ls() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

export function readPins() {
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
		if (out.length === PINS_CAP) break;
	}
	return out;
}

function write(ids) {
	try {
		ls()?.setItem(KEY, JSON.stringify(ids.slice(0, PINS_CAP)));
	} catch {
		// Private mode or a full quota: pins stay in memory for this session.
	}
}

export function togglePin(ids, id) {
	const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
	write(next);
	return next;
}

export function prunePins(ids, sessions) {
	const live = new Set(sessions.map((s) => s.id));
	const next = ids.filter((id) => live.has(id));
	if (next.length !== ids.length) write(next);
	return next;
}

/** Stable: pinned rows lead, input order (session.list, newest-first) kept otherwise. */
export function sortPinned(sessions, ids) {
	const pinned = new Set(ids);
	return sessions.slice().sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)));
}

export function pinButton(session, pressed, onToggle, label) {
	const btn = document.createElement("button");
	btn.type = "button";
	btn.className = "session-pin";
	btn.textContent = pressed ? "★" : "☆";
	btn.setAttribute("aria-label", (pressed ? "Unpin " : "Pin ") + label);
	btn.setAttribute("aria-pressed", String(pressed));
	btn.addEventListener("click", (ev) => {
		ev?.stopPropagation?.();
		onToggle(session.id);
	});
	return btn;
}

/** Owns pin + Pinned-only state. `render` is called after each mutation. */
export function mountPins(container, render) {
	let ids = readPins();
	let only = false;
	const chip = document.createElement("button");
	chip.type = "button";
	chip.className = "session-pin-chip";
	chip.textContent = "Pinned";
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
		apply(sessions) {
			ids = prunePins(ids, sessions);
			const kept = only ? sessions.filter((s) => ids.includes(s.id)) : sessions;
			return sortPinned(kept, ids);
		},
		button(session, label) {
			return pinButton(session, ids.includes(session.id), (id) => {
				ids = togglePin(ids, id);
				render();
			}, label);
		},
	};
}
