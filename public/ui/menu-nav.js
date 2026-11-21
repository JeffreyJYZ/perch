// One navigation implementation for the chords in keys.js and the File/Go menu rows.
// A menu row parks its action on the ui-state channel; the tick hands it to the commander,
// whose default branch delegates here. No second cycle body exists.

function sessionsOf(ctx) {
	const list = ctx?.state?.get?.("sessions");
	return Array.isArray(list) ? list : [];
}

function indexOf(list, id) {
	return list.findIndex((session) => session.id === id);
}

function wrapped(list, base, step) {
	return list[(((base + step) % list.length) + list.length) % list.length];
}

function unreadOf(marker) {
	const count = Number(marker) || 0;
	return count > 0 || (Boolean(marker) && !Number.isFinite(Number(marker)));
}

/** Forward/back one session. The chords and the Go rows share this one body. */
export function cycle(ctx, step) {
	const list = sessionsOf(ctx);
	if (!list.length) return;
	const at = indexOf(list, ctx?.state?.get?.("activeId"));
	// From no active session, forward starts at the first and back at the last.
	const base = at < 0 ? (step > 0 ? -1 : 0) : at;
	const next = wrapped(list, base, step);
	ctx.command?.("session.select", { id: next.id });
}

/** One walk either way: read sessions are skipped and the list wraps. Nothing unread opens nothing. */
export async function cycleUnread(ctx, direction) {
	const list = sessionsOf(ctx);
	if (!list.length || typeof ctx?.invoke !== "function") return;
	const counts = await ctx.invoke("unread.list");
	if (!counts || typeof counts !== "object" || Array.isArray(counts)) return;
	const active = ctx?.state?.get?.("activeId");
	const at = indexOf(list, active);
	const base = at < 0 ? (direction > 0 ? -1 : 0) : at;
	for (let n = 1; n <= list.length; n++) {
		const session = wrapped(list, base, direction * n);
		if (session.id !== active && unreadOf(counts[session.id])) {
			ctx.command?.("session.select", { id: session.id });
			return;
		}
	}
}

/**
 * The eight page actions the File/Go rows park. `commands.js` delegates here in its default
 * branch, so its switch stays under the line cap. Returns true when the name was one of ours.
 */
export function createMenuNav({ ctx, controls, openSession }) {
	const handlers = {
		"session.open": (payload) => {
			if (payload?.id) return openSession?.(payload.id);
			return controls?.palette?.open?.(); // "Open Session…" is the session picker
		},
		"tab.close": (payload) =>
			controls?.tabs?.close?.(payload?.id ?? ctx?.state?.get?.("activeId")),
		"session.next": () => cycle(ctx, 1),
		"session.previous": () => cycle(ctx, -1),
		"session.nextUnread": () => cycleUnread(ctx, 1),
		"session.previousUnread": () => cycleUnread(ctx, -1),
		"session.back": () => controls?.history?.back?.(),
		"session.forward": () => controls?.history?.forward?.(),
	};
	return (name, payload = {}) => {
		const handler = handlers[name];
		if (!handler) return false;
		void handler(payload);
		return true;
	};
}
