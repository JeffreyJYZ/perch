// Wave 93d — keyboard-only focus class for the window chrome. The class marks
// that keys, not a pointer, drove the last interaction; CSS still uses the
// browser's own :focus-visible to decide which element draws the ring.

const NAV_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export function isNavKey(key) {
	return NAV_KEYS.has(key);
}

export function mountFocusClass(doc = globalThis.document) {
	const app = doc?.getElementById?.("app");
	if (!doc?.addEventListener || !app?.classList) return () => {};
	const onKey = (event) => {
		if (isNavKey(event.key)) app.classList.add("is-focus-visible");
	};
	const onPointer = () => app.classList.remove("is-focus-visible");
	doc.addEventListener("keydown", onKey, true);
	doc.addEventListener("pointerdown", onPointer, true);
	return () => {
		doc.removeEventListener?.("keydown", onKey, true);
		doc.removeEventListener?.("pointerdown", onPointer, true);
	};
}
