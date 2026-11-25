// Shared overflow affordance and menu focus trap for both tab-strip modes.
// The glyph is a CSS-drawn icon, never three periods of the body font.
export function overflowIcon(doc) {
	const icon = doc.createElement("span");
	icon.className = "tab-overflow-icon";
	icon.setAttribute?.("aria-hidden", "true");
	// Three filled circles in one inline SVG: an icon, never a text ellipsis.
	icon.innerHTML =
		'<svg viewBox="0 0 16 16" width="16" height="16" focusable="false" aria-hidden="true">' +
		'<circle cx="3" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/>' +
		'<circle cx="13" cy="8" r="1.5"/></svg>';
	return icon;
}

/** Escape closes and returns focus; Tab cycles inside the menu, like composer overflow. */
export function tabMenuKeys(menuItems, close) {
	return (event) => {
		if (event?.key === "Escape") {
			event.preventDefault?.();
			close();
			return;
		}
		if (event?.key !== "Tab") return;
		const items = menuItems();
		if (!items.length) return;
		const first = items[0];
		const last = items[items.length - 1];
		const active = event.target ?? first;
		if (event.shiftKey && (active === first || !items.includes(active))) {
			event.preventDefault?.();
			last.focus?.();
		} else if (!event.shiftKey && (active === last || !items.includes(active))) {
			event.preventDefault?.();
			first.focus?.();
		}
	};
}
