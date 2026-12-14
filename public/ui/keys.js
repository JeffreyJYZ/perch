// The document's one keydown listener. Chords come from the resolved table the
// backend returns in settings, so a rebind takes effect on the next press and
// the chord it replaced answers nothing. The actions live in keys-actions.js.

import { resolve } from "./keymap.js";
import { dispatch } from "./keys-actions.js";
import { editableOf } from "./edit-actions.js";

function savedOf(ctx) {
	const saved = ctx?.state?.get?.("settings")?.keybinds?.chords;
	return saved && typeof saved === "object" ? saved : undefined;
}

/** Install the listener on `target` (the document in the app); returns a detach function. */
export function mount(target, ctx, controls) {
	function keydown(event) {
		const action = resolve(event, savedOf(ctx));
		if (!action) return;
		// A bare (modifier-less) chord must never steal a keystroke from a text
		// field: typing ? in the composer is input, not a shortcut. Chords that
		// carry mod/ctrl/alt keep working while a field is focused.
		const hasModifier = Boolean(event?.metaKey || event?.ctrlKey || event?.altKey);
		const active = target?.activeElement ?? (typeof document !== "undefined" ? document.activeElement : null);
		if (!hasModifier && editableOf(active)) return;
		// The one zoom action goes through the commander so the menu and the chord
		// share the same reset; page-zoom also answers a raw Cmd+0.
		if (action === "zoomReset") {
			event.preventDefault?.();
			ctx.command?.("view.zoomReset");
			return;
		}
		dispatch(action, event, ctx, controls);
	}
	target.addEventListener("keydown", keydown);
	return () => target.removeEventListener?.("keydown", keydown);
}
