// Dev-only capture hook for the review pane's first file disclosure. The review
// screen parks `review.expand` just after it opens the pane; a request that lands
// before the async diff has drawn its rows is held for the next draw. Default rows
// stay collapsed: only these functions set `open`, and the backend seam refuses in
// a built bundle.
let held = false;

/** Walk by class so the hook works in WebKit and the page-unit DOM stub alike. */
function firstFileRow(node) {
	for (const kid of [...(node?.children ?? [])]) {
		if (kid.classList?.contains?.("rp-file")) return kid;
		const hit = firstFileRow(kid);
		if (hit) return hit;
	}
	return null;
}

/** Expand the first row, or hold the request until the rows exist. */
export function expandFirstFile(list) {
	const row = firstFileRow(list);
	if (!row) {
		held = true;
		return false;
	}
	row.open = true;
	held = false;
	return true;
}

/** Called after drawFiles, so a request made during the loading line is not lost. */
export function applyHeldExpand(list) {
	if (held) expandFirstFile(list);
}

export function clearHeldExpand() {
	held = false;
}
