// The palette's visual sheet mounts from its own module: one id'd link, so a second
// mount (or the model picker sharing the sheet) never adds another. index.html is not
// edited; every other wave-93 surface registers its sheet the same way.

export const PALETTE_LINK = "perch-overlay-palette-css";

export function ensurePaletteStyles(doc = globalThis.document) {
	const head = doc?.head;
	if (!head) return;
	// head.children is an HTMLCollection in the page: it has no .some, unlike the test stub.
	const found = Array.from(head.children || []).some((node) => node.id === PALETTE_LINK);
	if (found) return;
	const link = doc.createElement("link");
	link.id = PALETTE_LINK;
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/overlay-palette.css");
	head.appendChild(link);
}
