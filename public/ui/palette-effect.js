// Palette's backend-effect row. Kept apart so palette.js stays under the line
// cap; the failure stays the backend's own sentence on the same note surface.

/** Draw a one-line note through view state, the same surface the buttons use. */
function note(ctx, text) {
	const items = [...(ctx.state?.get?.("items") ?? []), { kind: "note", text }];
	ctx.state?.set?.("items", items);
}

/** A backend command whose answer is a note; a refusal is not wrapped or rephrased. */
export async function runEffect(ctx, entry) {
	let answer;
	try {
		answer = await globalThis.window?.crust?.invoke?.(entry.effect);
	} catch (error) {
		note(ctx, error?.message ? String(error.message) : String(error));
		return;
	}
	if (!answer) return;
	note(ctx, `Configuration reloaded: ${answer.servers} servers.`);
}
