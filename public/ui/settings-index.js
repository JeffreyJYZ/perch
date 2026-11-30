// Settings section index. Section discovery lives in its own module so both
// files stay under the line cap; this file owns the marker and scroll contract.
import { INDEX_ID, idOf, kids, sectionsOf } from "./settings-index-sections.js";
import { reserveTail } from "./settings-tail.js";
export { sectionsOf } from "./settings-index-sections.js";

// The sticky settings head covers this band, so a heading below it still owns
// the viewport. It is the --p-head-height token, named here for the fake-DOM tests.
const EDGE = 40;

const topOf = (node) =>
	(typeof node?.getBoundingClientRect === "function" ? node.getBoundingClientRect().top : null);

/**
 * The last entry whose anchor is at or above the sticky band's bottom. A card row
 * is anchored by the card boundary scroll-into-view aligns; its heading sits lower,
 * so anchoring on the heading would mark the card above it.
 */
function nearest(entries, container) {
	const base = topOf(container) ?? 0;
	let current = 0;
	entries.forEach((entry, i) => {
		const top = topOf(entry.target ?? entry.section) ?? topOf(entry.heading);
		// One pixel covers a fractional scroll landing on a retina scrollport.
		if (top !== null && top - base <= EDGE + 1) current = i;
	});
	return current;
}

const containerOf = (form) => form.parentElement || form.parentNode || form;

/** Build (or rebuild) the index inside a mounted settings form. Idempotent. */
export function mountIndex(form) {
	if (!form) return null;
	form.__settingsIndex?.destroy();
	findNav(form)?.remove?.();

	const entries = sectionsOf(form);
	const container = containerOf(form);
	// Reserve travel below the last card so every section can park under the band.
	const reserve = reserveTail(container, entries.at(-1)?.section);
	const nav = document.createElement("nav");
	nav.id = INDEX_ID;
	nav.className = "settings-index";
	nav.setAttribute("aria-label", "Settings sections");
	const list = document.createElement("ul");
	list.className = "settings-index-list";
	nav.append(list);

	const buttons = entries.map(({ section, heading, label }) => {
		const item = document.createElement("li");
		item.className = "settings-index-item";
		const button = document.createElement("button");
		button.type = "button";
		button.className = "settings-index-link";
		button.textContent = label;
		button.setAttribute("aria-controls", section.id || "");
		item.append(button);
		list.append(item);
		return button;
	});
	if (typeof form.insertBefore === "function") form.insertBefore(nav, kids(form)[0] || null);
	else form.appendChild(nav);

	function mark(index) {
		buttons.forEach((button, i) => {
			if (i === index) button.setAttribute("aria-current", "true");
			else button.removeAttribute?.("aria-current");
		});
	}

	const win = typeof window === "undefined" ? null : window;
	function reducedMotion() {
		// A fake DOM may carry no matchMedia; an unknown preference is the moving default.
		if (typeof win?.matchMedia !== "function") return false;
		return win.matchMedia("(prefers-reduced-motion: reduce)").matches;
	}
	/**
	 * One path for a click and a parked section: align the target under the band, then
	 * mark it. A click animates; a parked section lands at once, so a capture can never
	 * frame a half-finished scroll.
	 */
	function go(index, animate) {
		const entry = entries[index];
		if (!entry) return false;
		// The overlay is hidden at mount, so the rAF reservation has no visible
		// viewport yet. Grow the range now, before the browser clamps the scroll.
		reserve();
		const options = { block: "start" };
		if (animate && !reducedMotion()) options.behavior = "smooth";
		(entry.target ?? entry.section).scrollIntoView?.(options);
		mark(index);
		return true;
	}

	function activate(index) {
		const entry = entries[index];
		if (!go(index, true)) return;
		entry.heading.tabIndex = -1;
		entry.heading.focus?.({ preventScroll: true });
	}

	function atBottom(container) {
		const height = container?.clientHeight;
		const full = container?.scrollHeight;
		return typeof height === "number" && typeof full === "number" &&
			Number(container?.scrollTop || 0) + height >= full - 1;
	}
	function update() {
		if (!entries.length) return;
		// At the very top the pane shows the first section; temporary pre-layout
		// rects must never make a lower section win. At the very bottom the tail
		// clearance lets the last card carry its boundary up to the band.
		if (container?.scrollTop === 0) mark(0);
		else if (atBottom(container)) mark(entries.length - 1);
		else mark(nearest(entries, container));
	}
	function syncOverflow() {
		if (typeof nav.scrollHeight !== "number") return;
		nav.classList?.toggle("is-overflowing", nav.scrollHeight > nav.clientHeight + 1);
	}
	function afterLayout() {
		const settled = () => { reserve(); update(); };
		if (typeof win?.requestAnimationFrame === "function") {
			return win.requestAnimationFrame(settled);
		}
		settled();
		return null;
	}
	function onResize() {
		syncOverflow();
		afterLayout();
	}
	const listen = (node, fn) => {
		if (node && node !== form && typeof node.addEventListener === "function") {
			node.addEventListener("scroll", fn, { passive: true });
			return true;
		}
		return false;
	};
	const onContainer = listen(container, update);
	const onForm = typeof form.addEventListener === "function" && container !== form;
	if (onForm) form.addEventListener("scroll", update, { passive: true });
	if (win?.addEventListener) win.addEventListener("resize", onResize);
	// A plain settings.open has no section to navigate. Reserve when the overlay
	// becomes visible so a manual scroll reaches the last card too.
	const observer = typeof MutationObserver === "function" && container?.nodeType === 1
		? new MutationObserver(() => { reserve(); afterLayout(); })
		: null;
	observer?.observe(container, { attributes: true, attributeFilter: ["hidden"] });
	buttons.forEach((button, i) => button.addEventListener?.("click", () => activate(i)));
	// The first section is current as soon as the nav mounts. A hidden or
	// throttled webview may never deliver the rAF that refines it, so mark here.
	mark(0);
	const frame = afterLayout();
	queueMicrotask?.(syncOverflow);

	const controller = {
		entries,
		update,
		/**
		 * The one call a rendered section goes through: it scrolls the card under the
		 * band and marks it. A parked section, a Help menu row and the palette all
		 * arrive here, so the mark can never lag the pane wherever it was opened from.
		 */
		select(sectionId) {
			const at = entries.findIndex((entry) =>
				entry.section.id === `section-${sectionId}` ||
				String(entry.label).toLowerCase() === String(sectionId).toLowerCase(),
			);
			if (at >= 0) go(at, false);
		},
		destroy() {
			if (onContainer) container.removeEventListener?.("scroll", update);
			if (onForm) form.removeEventListener?.("scroll", update);
			win?.removeEventListener?.("resize", onResize);
			observer?.disconnect();
			if (frame !== null) win?.cancelAnimationFrame?.(frame);
			findNav(form)?.remove?.();
			if (form.__settingsIndex === controller) form.__settingsIndex = null;
		},
	};
	form.__settingsIndex = controller;
	return controller;
}

function findNav(node) {
	if (idOf(node) === INDEX_ID) return node;
	for (const kid of kids(node)) {
		const found = findNav(kid);
		if (found) return found;
	}
	return null;
}
