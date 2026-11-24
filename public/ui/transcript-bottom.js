// Page half of the `transcript-bottom` capture screen. The backend parks one action;
// this scrolls the real transcript node to its last row. No OS input, no focus change.
// Dev-only by construction: the backend seam refuses in a built bundle.

export const TRANSCRIPT_ID = "transcript";
export const BOTTOM_ACTION = "transcript.bottom";

/**
 * Scroll once to the tail. `scrollTop = scrollHeight` is what transcript.js's own
 * follow control uses, so a second call is harmless: the view stays at the end.
 * A missing node draws one warn and changes nothing. doc/warn are injected in tests.
 */
export function scrollTranscriptBottom(
	doc = globalThis.document,
	warn = (line) => console.warn(line),
) {
	const node = doc?.getElementById?.(TRANSCRIPT_ID);
	if (!node || typeof node.scrollTop !== "number" || typeof node.scrollHeight !== "number") {
		warn(`${BOTTOM_ACTION}: #${TRANSCRIPT_ID} missing; nothing scrolled`);
		return false;
	}
	node.scrollTop = node.scrollHeight;
	return true;
}
