// A docked panel sits above the composer. Reserve at least its height at the bottom
// of whichever content box is showing, so the last line or the welcome action is
// never cut where the dock begins. The reservation rounds up to the 4px grid:
// padding is invisible space, so a taller, on-grid pad clears the dock and passes
// the grid rule. Both docks are in-flow strips; both count when open.
export const DOCK_SELECTORS = [".browser-pane", ".terminal-dock:not([hidden])"];
// Three sibling scroll boxes share the main column: the transcript, the welcome
// and the home landing. Only one paints at a time, but all three can mount, so
// every one carries the same reservation and the state never decides the pad.
export const CONTENT_SELECTORS = [
	"#transcript",
	".transcript",
	"#onboarding-host",
	".onboarding-host",
	"#home-host",
	".home-host",
];
export const PAD_PROPERTY = "--dock-pad";
export const GRID = 4;

/**
 * Ceiling a dock height to the grid. Zero stays zero, and a partial pixel never
 * leaves the reservation short: the applied pad is always >= the measured height.
 */
export function gridPad(height) {
	const value = Number.isFinite(height) ? Math.max(0, height) : 0;
	return Math.ceil(value / GRID) * GRID;
}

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

/**
 * Write the grid-rounded reservation to one scroll box; its CSS uses it as
 * padding-bottom. With no open dock the property is removed, not zeroed, so the
 * CSS fallback supplies the ordinary bottom gutter. Returns the measured height.
 */
export function applyDockPad(box, height) {
	if (!box?.style) return 0;
	if (!Number.isFinite(height) || height <= 0) {
		if (typeof box.style.removeProperty === "function") box.style.removeProperty(PAD_PROPERTY);
		else delete box.style[PAD_PROPERTY];
		return height;
	}
	const value = `${gridPad(height)}px`;
	if (typeof box.style.setProperty === "function") box.style.setProperty(PAD_PROPERTY, value);
	else box.style[PAD_PROPERTY] = value;
	return height;
}

export function transcriptOf(doc) {
	return doc?.querySelector?.("#transcript") ?? doc?.querySelector?.(".transcript") ?? null;
}

/** Every content box in this document, deduped: ids and classes name the same node. */
export function contentBoxesOf(doc) {
	const boxes = [];
	for (const selector of CONTENT_SELECTORS) {
		const box = doc?.querySelector?.(selector);
		if (box && !boxes.includes(box)) boxes.push(box);
	}
	return boxes;
}

/** One sync: measure every open dock, then pad every content scroll box. */
export function syncDockPad(doc = globalThis.document, boxes = contentBoxesOf(doc)) {
	const height = measureDockPad(doc);
	for (const box of boxes) applyDockPad(box, height);
	return height;
}

/**
 * One watcher for both docks. A resize observer follows dock content, the window
 * listener follows layout, fullscreenchange follows the chrome transition, and a
 * mutation listener re-attaches when a dock or a content box mounts or is removed.
 * Sync re-resolves the boxes too, so the welcome's scroll box is padded the moment
 * it replaces a session's transcript, without a state change having to call in.
 */
export function watchDockPad(
	doc = globalThis.document,
	{ Observer = globalThis.ResizeObserver, win = globalThis.window, Mutation = globalThis.MutationObserver } = {},
) {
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

	/** Re-attach to current docks, then write the current height to every content box. */
	function sync() {
		attach();
		return syncDockPad(doc);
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
			for (const box of contentBoxesOf(doc)) applyDockPad(box, 0);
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
