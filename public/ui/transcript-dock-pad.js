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

/**
 * One watcher for both docks. A resize observer follows dock content, the window
 * listener follows layout, fullscreenchange follows the chrome transition, and a
 * mutation listener re-attaches when a dock mounts or is removed. Sync re-attaches
 * to the docks that exist now, so a removed dock is never left observed.
 */
export function watchDockPad(
	doc = globalThis.document,
	{ Observer = globalThis.ResizeObserver, win = globalThis.window, Mutation = globalThis.MutationObserver } = {},
) {
	const transcript = transcriptOf(doc);
	const observed = new Set();
	const observer = typeof Observer === "function" ? new Observer(() => sync()) : null;

	function attach() {
		if (typeof observer?.observe !== "function") return;
		const current = new Set();
		for (const selector of DOCK_SELECTORS) {
			const dock = doc?.querySelector?.(selector);
			if (dock) current.add(dock);
		}
		for (const dock of current) {
			if (!observed.has(dock)) {
				observer.observe(dock);
				observed.add(dock);
			}
		}
		for (const dock of observed) {
			if (!current.has(dock)) {
				observer.unobserve?.(dock);
				observed.delete(dock);
			}
		}
	}

	/** Re-attach to current docks, then write the current height. */
	function sync() {
		attach();
		return syncDockPad(doc, transcript);
	}

	win?.addEventListener?.("resize", sync);
	win?.addEventListener?.("fullscreenchange", sync);
	doc?.addEventListener?.("fullscreenchange", sync);
	const mutations =
		typeof Mutation === "function" && doc?.body?.nodeType === 1 ? new Mutation(() => sync()) : null;
	mutations?.observe?.(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
	sync();
	return {
		sync,
		observed: () => new Set(observed),
		stop() {
			observer?.disconnect?.();
			mutations?.disconnect?.();
			win?.removeEventListener?.("resize", sync);
			win?.removeEventListener?.("fullscreenchange", sync);
			doc?.removeEventListener?.("fullscreenchange", sync);
			observed.clear();
			applyDockPad(transcript, 0);
		},
	};
}

const watches = new WeakMap();

/** One watcher per document: every dock lifecycle point shares it, so no listener is doubled. */
export function dockPadWatch(doc, win = globalThis.window) {
	if (!doc) return null;
	let watch = watches.get(doc);
	if (!watch) {
		watch = watchDockPad(doc, { win });
		watches.set(doc, watch);
	}
	return watch;
}
