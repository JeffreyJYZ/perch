// The document's one keydown listener. Chords come from the resolved table the
// backend returns in settings, so a rebind takes effect on the next press and
// the chord it replaced answers nothing. A plain DOM event is the whole seam.

import { resolve } from "./keymap.js";

function savedOf(ctx) {
	const saved = ctx?.state?.get?.("settings")?.keybinds?.chords;
	return saved && typeof saved === "object" ? saved : undefined;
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
			// palette has no surface yet; an unhandled action neither consumes the key
			// nor invents a command.
			default:
				break;
		}
	}
	target.addEventListener("keydown", keydown);
	return () => target.removeEventListener?.("keydown", keydown);
}
