// Settings is a <section> overlay, not a native dialog: it needs its own focus
// entry, containment and Escape contract. No cursor, no OS input, no dependency
// on the palette or model picker.

const STOPS = "button, input, select, textarea, [tabindex]";

/** First usable control in the panel. Close is the designed entry point. */
export function focusTarget(panel) {
	const close = panel?.querySelector?.("#settings-close");
	if (close && !close.disabled) return close;
	const stops = Array.from(panel?.querySelectorAll?.(STOPS) ?? []);
	return stops.find((node) => !node.disabled && node.tabIndex >= 0) ?? null;
}

export function mountSettingsOverlay(panel) {
	const doc = globalThis.document;
	let opener = null;

	// A Tab default or a programmatic nudge that lands behind the overlay is
	// pulled back. A move inside the panel is left alone.
	doc?.addEventListener?.("focusin", (event) => {
		if (!panel || panel.hidden) return;
		if (panel.contains?.(event.target)) return;
		focusTarget(panel)?.focus?.({ preventScroll: true });
	});

	panel?.addEventListener?.("keydown", (event) => {
		if (event.key !== "Escape") return;
		event.preventDefault?.();
		close();
	});

	function open() {
		if (!panel || !panel.hidden) return;
		opener = doc?.activeElement ?? null;
		panel.hidden = false;
		focusTarget(panel)?.focus?.({ preventScroll: true });
	}

	function close() {
		if (!panel || panel.hidden) return;
		panel.hidden = true;
		const back = opener;
		opener = null;
		back?.focus?.({ preventScroll: true });
	}

	return { open, close };
}
