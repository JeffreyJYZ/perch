// Clipboard write with the execCommand fallback the transcript uses. Kept apart
// from the session menu so the branch picker can share the 200-line budget.

function legacyCopy(text) {
	const doc = globalThis.document;
	if (!doc?.createElement || !doc.execCommand) return false;
	const field = doc.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.cssText = "position:fixed;top:0;opacity:0";
	doc.body?.appendChild?.(field);
	field.select?.();
	try { return doc.execCommand("copy") !== false; } finally { field.remove?.(); }
}

export async function copyText(text) {
	const nav = globalThis.navigator;
	if (nav?.clipboard?.writeText) {
		try {
			await nav.clipboard.writeText(text);
			return true;
		} catch { /* fall through to the execCommand fallback */ }
	}
	return legacyCopy(text);
}
