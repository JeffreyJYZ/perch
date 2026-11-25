// Shared overflow affordance and menu focus trap for both tab-strip modes.
// The glyph is a drawn icon, never three periods of the body font.

const SVG_NS = "http://www.w3.org/2000/svg";
const svgEl = (doc, name) =>
	doc.createElementNS?.(SVG_NS, name) ?? doc.createElement(name);

/** Three filled circles in one inline SVG. Every overflow button uses this one helper. */
export function overflowSvg(doc) {
	const svg = svgEl(doc, "svg");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("width", "16");
	svg.setAttribute("height", "16");
	svg.setAttribute("focusable", "false");
	svg.setAttribute("aria-hidden", "true");
	for (const cx of [3, 8, 13]) {
		const circle = svgEl(doc, "circle");
		circle.setAttribute("cx", String(cx));
		circle.setAttribute("cy", "8");
		circle.setAttribute("r", "1.5");
		svg.append(circle);
	}
	return svg;
}

export function overflowIcon(doc) {
	const icon = doc.createElement("span");
	icon.className = "tab-overflow-icon";
	icon.setAttribute?.("aria-hidden", "true");
	icon.append(overflowSvg(doc));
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
