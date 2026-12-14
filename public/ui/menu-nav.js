// One navigation implementation for the chords in keys.js and the File/Go menu rows.
// A menu row parks its action on the ui-state channel; the tick hands it to the commander,
// whose default branch delegates here. No second cycle body exists.
import { createBrowserPane } from "./browser-pane.js";
import { createReviewPane } from "./review-pane.js";
import { createEditActions } from "./edit-actions.js";
import { dispatch } from "./keys-actions.js";
import { nextProject } from "./cycle.js";
import { runEffect } from "./palette-effect.js";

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
 * The page actions the File/Go rows and the capture seam park. `commands.js` delegates here in
 * its default branch, so its switch stays under the line cap. Returns true when the name was ours.
 */
export function createMenuNav({
	ctx,
	controls,
	openSession,
	crust = globalThis.window?.crust,
	editActions = undefined,
}) {
	// The View → Browser row parks a page action. The pane self-mounts on first toggle, so no
	// index.html or app.js edit is needed, and commands.js stays at its 200-line cap.
	let browserPane = null;
	const browser = () =>
		(browserPane ??= createBrowserPane({ crust, doc: globalThis.document, win: globalThis.window }));
	let browserErrorPane = null;
	const browserError = () =>
		(browserErrorPane ??= createBrowserPane({
			crust,
			doc: globalThis.document,
			win: globalThis.window,
			initialUrl: "http://127.0.0.1:1/",
		}));
	// The View → Review pane row and the palette row share this one pane. It self-mounts
	// beside the transcript on first toggle, so no index.html or app.js edit is needed.
	let reviewPane = null;
	const review = () => (reviewPane ??= createReviewPane({ ctx, doc: globalThis.document }));
	// The Edit rows park page actions. One lazy editor reads the live DOM when a row is chosen,
	// so a refusal never turns into a transcript note. Paste has no row: Cmd+V belongs to
	// WebKit's own editing command, and a native accelerator would swallow the keystroke.
	let edit = editActions ?? null;
	const editRun = (name) => (edit ??= createEditActions()).run(name);
	const handlers = {
		"browser.toggle": () => browser().toggle(),
		"browser.error": () => browserError().toggle(),
		"review.toggle": () => review().toggle(),
		"edit.cut": () => editRun("cut"),
		"edit.copy": () => editRun("copy"),
		"edit.delete": () => editRun("delete"),
		"edit.selectAll": () => editRun("selectAll"),
		// The App → Reload configuration row parks the palette's own effect: one note, the count,
		// and the backend's sentence verbatim on refusal. No second note implementation here.
		"config.reload": () => runEffect(ctx, { effect: "config.reload" }),
		// The View → Sidebar row runs the toggleSidebar chord's own action, so the rail flip has
		// one body and the menu never grows a second copy of it.
		"sidebar.toggle": () => dispatch("toggleSidebar", {}, ctx, controls),
		// The terminal dock is mounted once in app.js as controls.terminal; this is that same
		// toggle the chord and palette row use, reached by name for the dev capture seam.
		"terminal.toggle": () => controls?.terminal?.toggle?.(),
		// The home chord's own toggle, reached by name for the dev capture seam. It clears the
		// active session so the welcome draws from an action, not from an empty boot state.
		"home.toggle": () => dispatch("home", {}, ctx, controls),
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
		"session.nextProject": () => nextProject(ctx, 1),
		"session.previousProject": () => nextProject(ctx, -1),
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
