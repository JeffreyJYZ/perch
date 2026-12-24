// Keep a following transcript at its tail when the pane returns from being
// hidden by the empty-session welcome. A resize is not a render; without this,
// the first item lands behind the fold.

/**
 * @param {Element} root scroll container
 * @param {() => boolean} following whether the reader is still at the tail
 * @param {() => void} pin move the view to the newest item
 */
export function followOnShow(root, following, pin) {
	if (typeof globalThis.ResizeObserver !== "function") return null;
	const observer = new globalThis.ResizeObserver(() => {
		if (following()) pin();
	});
	observer.observe(root);
	return observer;
}
