// Real page zoom. The root element's `zoom` scales layout, not just text. The
// independent --scale/fontSize setting is never touched here.
import { DEFAULT_CHORDS } from "./keymap-catalog.js";
import { formatChord } from "./keymap-glyphs.js";

export const ZOOM_MIN = 50;
export const ZOOM_MAX = 200;
export const ZOOM_STEP = 10;
export const ZOOM_DEFAULT = 100;

/** The zoom handler's own chord table: the in/out keys it answers to, plus the
 *  catalog's reset chord, so the Appearance hint reads the bindings, not a sentence. */
export const ZOOM_CHORDS = Object.freeze({
	in: "mod+=",
	out: "mod+-",
	reset: DEFAULT_CHORDS.zoomReset,
});

/** One muted line assembled from the chords, never a hardcoded sentence. */
export function zoomHintText() {
	return `${formatChord(ZOOM_CHORDS.in)} / ${formatChord(ZOOM_CHORDS.out)} to zoom, ${formatChord(ZOOM_CHORDS.reset)} resets`;
}

/** Clamp both ends and keep the value on the ten-point grid. */
export function clampZoom(value) {
	const n = Number(value);
	if (!Number.isFinite(n)) return ZOOM_DEFAULT;
	return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n / ZOOM_STEP) * ZOOM_STEP));
}

export function createPageZoom({
	doc = globalThis.document,
	win = globalThis.window,
} = {}) {
	let percent = ZOOM_DEFAULT;
	let valueNode = null;

	function draw() {
		if (doc?.documentElement?.style) doc.documentElement.style.zoom = `${percent}%`;
		if (valueNode) valueNode.textContent = `${percent}%`;
	}

	function set(value) {
		percent = clampZoom(value);
		draw();
		return percent;
	}

	function step(direction) {
		return set(percent + (Number(direction) < 0 ? -ZOOM_STEP : ZOOM_STEP));
	}

	function reset() {
		return set(ZOOM_DEFAULT);
	}

	/** Ctrl/Cmd+wheel: pinch-trackpad gesture. The listener is non-passive so the page cannot scroll. */
	function onWheel(event) {
		if (!event?.ctrlKey && !event?.metaKey) return;
		event.preventDefault?.();
		step(event.deltaY < 0 ? 1 : -1);
	}

	/** Cmd+= / Cmd+- zoom; Cmd+0 resets. The same reset is also a bindable chord in keys.js. */
	function onKeydown(event) {
		if (!event?.metaKey && !event?.ctrlKey) return;
		if (event.altKey) return;
		const key = String(event?.key ?? "").toLowerCase();
		if (key === "=" || key === "+" || key === "-" || key === "_") {
			event.preventDefault?.();
			step(key === "=" || key === "+" ? 1 : -1);
		} else if (key === "0") {
			event.preventDefault?.();
			reset();
		}
	}

	/** A read-only value and a Reset button inside the existing Appearance section. */
	function mountSettingsRow() {
		const host = doc?.getElementById?.("section-appearance");
		// Call through the owner: WebKit's createElement rejects a detached receiver.
		const owner = typeof doc?.createElement === "function" ? doc : globalThis.document;
		if (!host || typeof owner?.createElement !== "function") return null;
		const create = (tag) => owner.createElement(tag);
		const row = create("div");
		row.className = "appearance-rail-row";
		row.setAttribute?.("data-page-zoom-row", "");
		const label = create("span");
		label.className = "field-label";
		label.textContent = "Page zoom";
		const hint = create("span");
		hint.className = "field-hint appearance-zoom-hint";
		hint.setAttribute?.("data-page-zoom-hint", "");
		hint.textContent = zoomHintText();
		const value = create("span");
		value.className = "control-note";
		value.setAttribute?.("data-page-zoom-value", "");
		value.setAttribute?.("aria-live", "polite");
		const button = create("button");
		button.type = "button";
		button.className = "appearance-zoom-reset";
		button.textContent = "Reset";
		button.setAttribute?.("aria-label", "Reset page zoom");
		button.addEventListener?.("click", () => reset());
		row.append(label, hint, value, button);
		host.append(row);
		valueNode = value;
		return row;
	}

	function mountWheel() {
		win?.addEventListener?.("wheel", onWheel, { passive: false });
		return () => win?.removeEventListener?.("wheel", onWheel);
	}

	function mountKeys() {
		doc?.addEventListener?.("keydown", onKeydown);
		return () => doc?.removeEventListener?.("keydown", onKeydown);
	}

	function mount() {
		mountWheel();
		mountKeys();
		mountSettingsRow();
		draw();
		return api;
	}

	const api = {
		get: () => percent,
		set,
		step,
		reset,
		mount,
		mountWheel,
		mountKeys,
		mountSettingsRow,
		onWheel,
		onKeydown,
	};
	return api;
}

/** The mount app.js calls once. Wheel and keys are bound for the window's lifetime. */
export function mountPageZoom(options) {
	return createPageZoom(options).mount();
}
