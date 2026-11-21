// The document's one keydown listener. Chords come from the resolved table the
// backend returns in settings, so a rebind takes effect on the next press and
// the chord it replaced answers nothing. A plain DOM event is the whole seam.

import { resolve } from "./keymap.js";
import { nextProject } from "./cycle.js";
import { toggleDock } from "./jobs.js";
import { openReviewRow } from "./transcript-diff.js";

function savedOf(ctx) {
	const saved = ctx?.state?.get?.("settings")?.keybinds?.chords;
	return saved && typeof saved === "object" ? saved : undefined;
}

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

function cycle(ctx, step) {
	const list = sessionsOf(ctx);
	if (!list.length) return;
	const at = indexOf(list, ctx?.state?.get?.("activeId"));
	// From no active session, forward starts at the first and back at the last.
	const base = at < 0 ? (step > 0 ? -1 : 0) : at;
	const next = wrapped(list, base, step);
	ctx.command?.("session.select", { id: next.id });
}

function unreadOf(marker) {
	const count = Number(marker) || 0;
	return count > 0 || (Boolean(marker) && !Number.isFinite(Number(marker)));
}

// One walk either way: forward starts at the first when none is active, backward at the last; read sessions are skipped and the list wraps.
async function cycleUnread(ctx, direction) {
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
	// Nothing unread: no command, no note, no banner.
}

// Opens the row through its own toggle listener, so diff is asked once.
function toggleReview(controls) {
	const root = controls?.transcriptRoot ?? globalThis.document?.getElementById?.("transcript");
	openReviewRow(root);
}

function toggleRail(controls) {
	const app = controls?.app ?? globalThis.document?.getElementById?.("app");
	if (!app?.dataset) return;
	if (app.dataset.sidebar === "hidden") delete app.dataset.sidebar;
	else app.dataset.sidebar = "hidden";
}

// A dialog owns focus while it is open. focusInput must not pull the caret out from under it.
function dialogOpen(controls) {
	return Boolean(
		controls?.palette?.isOpen?.() ||
			controls?.modelPicker?.isOpen?.() ||
			controls?.search?.isOpen?.(),
	);
}

function focusComposer(controls) {
	if (dialogOpen(controls)) return;
	const area = globalThis.document?.getElementById?.("prompt");
	if (!area) return;
	area.focus?.();
	const end = typeof area.value === "string" ? area.value.length : 0;
	try {
		area.setSelectionRange?.(end, end); // caret at the end, nothing selected
	} catch { /* a stub area has no real selection */ }
	area.scrollIntoView?.({ block: "nearest" });
}

/** Install the listener on `target` (the document in the app); returns a detach function. */
export function mount(target, ctx, controls) {
	function keydown(event) {
		const action = resolve(event, savedOf(ctx));
		switch (action) {
			case "search":
				event.preventDefault?.();
				controls?.search?.open?.();
				break;
			case "settings":
				event.preventDefault?.();
				ctx.command?.("settings.open");
				break;
			case "newSession":
				event.preventDefault?.();
				ctx.command?.("session.new");
				break;
			case "palette":
				event.preventDefault?.();
				controls?.palette?.open?.();
				break;
			case "nextSession":
				event.preventDefault?.();
				cycle(ctx, 1);
				break;
			case "previousSession":
				event.preventDefault?.();
				cycle(ctx, -1);
				break;
			case "nextUnread":
				event.preventDefault?.();
				void cycleUnread(ctx, 1);
				break;
			case "previousUnread":
				event.preventDefault?.();
				void cycleUnread(ctx, -1);
				break;
			case "toggleBottomPanel":
				event.preventDefault?.();
				toggleDock(controls);
				break;
			case "toggleReview":
				event.preventDefault?.();
				toggleReview(controls);
				break;
			case "home":
				event.preventDefault?.();
				controls?.home?.toggle?.();
				break;
			case "nextProject":
				event.preventDefault?.();
				nextProject(ctx);
				break;
			case "toggleSidebar":
				event.preventDefault?.();
				toggleRail(controls);
				break;
			case "debug":
				event.preventDefault?.();
				controls?.debug?.toggle?.();
				break;
			case "closeTab":
				event.preventDefault?.();
				ctx.command?.("tab.close");
				break;
			case "reopenTab":
				event.preventDefault?.();
				ctx.command?.("tab.reopen");
				break;
			case "focusInput":
				event.preventDefault?.();
				focusComposer(controls);
				break;
			case "historyBack":
				event.preventDefault?.();
				controls?.history?.back?.();
				break;
			case "historyForward":
				event.preventDefault?.();
				controls?.history?.forward?.();
				break;
			case "previousMessage":
				event.preventDefault?.();
				controls?.transcript?.previousMessage?.();
				break;
			case "nextMessage":
				event.preventDefault?.();
				controls?.transcript?.nextMessage?.();
				break;
			default: {
				// mod+1…9 come through as activateTab1…9. One branch keeps the switch
				// from growing nine near-identical cases, and the index stays data.
				const m = /^activateTab([1-9])$/.exec(action ?? "");
				if (m) {
					event.preventDefault?.();
					ctx.command?.("tab.activate", { index: Number(m[1]) });
				}
				break;
			}
		}
	}
	target.addEventListener("keydown", keydown);
	return () => target.removeEventListener?.("keydown", keydown);
}
