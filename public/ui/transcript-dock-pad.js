// A docked panel sits beside the transcript's tail. Reserve its exact height at
// the bottom of the scroll box so the last line is never cut where the dock
// begins. Both docks are in-flow strips; both count when open.
export const DOCK_SELECTORS = [".browser-pane", ".terminal-dock:not([hidden])"];
export const PAD_PROPERTY = "--dock-pad";

/** Sum the heights of open docks. A hidden or zero-height dock reserves nothing. */
export function measureDockPad(doc = globalThis.document) {
	let total = 0;
	for (const selector of DOCK_SELECTORS) {
		const dock = doc?.querySelector?.(selector);
		if (!dock || dock.hidden) continue;
		const height = dock.getBoundingClientRect?.()?.height ?? 0;
		if (Number.isFinite(height) && height > 0) total += height;
	}
	return total;
}

/** Write the measured height to the transcript; CSS uses it as padding-bottom. */
export function applyDockPad(transcript, height) {
	if (!transcript?.style) return 0;
	const value = `${Math.max(0, Number.isFinite(height) ? height : 0)}px`;
	if (typeof transcript.style.setProperty === "function") transcript.style.setProperty(PAD_PROPERTY, value);
	else transcript.style[PAD_PROPERTY] = value;
	return height;
}

export function transcriptOf(doc) {
	return doc?.querySelector?.("#transcript") ?? doc?.querySelector?.(".transcript") ?? null;
}

/** One sync: measure every open dock, then pad the transcript scroll box. */
export function syncDockPad(doc = globalThis.document, transcript = transcriptOf(doc)) {
	const height = measureDockPad(doc);
	applyDockPad(transcript, height);
	return height;
}

/** Observe dock resizes and window resizes; stop returns the transcript to zero. */
export function watchDockPad(doc = globalThis.document, { Observer = globalThis.ResizeObserver, win = globalThis.window } = {}) {
	const transcript = transcriptOf(doc);
	const sync = () => syncDockPad(doc, transcript);
	const observer = typeof Observer === "function" ? new Observer(sync) : null;
	for (const selector of DOCK_SELECTORS) {
		const dock = doc?.querySelector?.(selector);
		if (dock) observer?.observe?.(dock);
	}
	win?.addEventListener?.("resize", sync);
	sync();
	return {
		sync,
		stop() {
			observer?.disconnect?.();
			win?.removeEventListener?.("resize", sync);
			applyDockPad(transcript, 0);
		},
	};
}
