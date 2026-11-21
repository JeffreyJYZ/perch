// Insert a session-reference token at the composer caret. The palette calls this; the
// composer stays the single owner of the textarea and its input event.

/** Insert `@session:<active id>` at the `#prompt` caret, then focus and notify the composer. */
export function insertReference(ctx) {
	const id = ctx.state.get("activeId");
	const ta = document.getElementById("prompt");
	if (!id || !ta) return;
	const token = `@session:${id}`;
	const start = typeof ta.selectionStart === "number" ? ta.selectionStart : ta.value.length;
	const end = typeof ta.selectionEnd === "number" ? ta.selectionEnd : start;
	ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
	const caret = start + token.length;
	if (typeof ta.setSelectionRange === "function") ta.setSelectionRange(caret, caret);
	else {
		ta.selectionStart = caret;
		ta.selectionEnd = caret;
	}
	ta.focus();
	// The composer gates Send on its own input event, so a programmatic insert must announce it.
	if (typeof ta.dispatchEvent === "function" && typeof Event === "function") {
		ta.dispatchEvent(new Event("input", { bubbles: true }));
	} else {
		ta.fire?.("input");
	}
}
