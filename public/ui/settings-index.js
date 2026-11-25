// Settings section index. Entries are read from the mounted pane, never listed here.
// Real section roots are the form's direct children that are a <section>, carry
// `section-*`, or end in `-pane`; each root contributes its first heading plus any
// h3 subheading, in DOM order. Provider and Model are label-headed roots.
const INDEX_ID = "settings-index";
const PREFIX = "section-";
// The sticky settings head covers this band, so a heading below it still owns
// the viewport. It is the --p-head-height token, named here for the fake-DOM tests.
const EDGE = 40;
const CONTROL = new Set(["select", "input", "button", "option"]);

const kids = (node) => Array.from(node?.children || []);
const classes = (node) => String(node?.className || "").split(/\s+/).filter(Boolean);
const idOf = (node) => node?.id || node?.getAttribute?.("id") || "";

function isHeading(node) {
	const tag = String(node?.tagName || "").toLowerCase();
	return (tag === "label" || /^h[1-6]$/.test(tag)) &&
		classes(node).some((name) => name === "label" || name === "field-label");
}

function isSectionRoot(node) {
	if (!node || idOf(node) === INDEX_ID) return false;
	return idOf(node).startsWith(PREFIX) ||
		String(node.tagName || "").toLowerCase() === "section" ||
		classes(node).some((name) => name.endsWith("-pane"));
}

/** First heading plus any h3 subheading, in the order the page paints them. */
function headingsOf(root) {
	const out = [];
	let first = false;
	const walk = (node) => {
		for (const kid of kids(node)) {
			const sub = String(kid.tagName || "").toLowerCase() === "h3";
			if (isHeading(kid) && (!first || sub)) {
				out.push(kid);
				first = true;
			}
			walk(kid);
		}
	};
	walk(root);
	return out;
}

/** Heading text without the control labels a wrapping <label> also contains. */
function labelOf(heading) {
	let text = String(heading.textContent || "");
	const walk = (node) => {
		for (const kid of kids(node)) {
			if (CONTROL.has(String(kid.tagName || "").toLowerCase())) {
				const controlText = String(kid.textContent || "");
				if (controlText) text = text.replace(controlText, "");
			} else walk(kid);
		}
	};
	walk(heading);
	return text.trim();
}

/** One entry per real section heading, in DOM order, with control-free labels. */
export function sectionsOf(form) {
	const out = [];
	for (const child of kids(form)) {
		if (!isSectionRoot(child)) continue;
		for (const heading of headingsOf(child)) {
			const label = labelOf(heading);
			if (label) out.push({ section: child, heading, label });
		}
	}
	return out;
}

const topOf = (node) =>
	(typeof node?.getBoundingClientRect === "function" ? node.getBoundingClientRect().top : null);

/** The last heading at or above the scroll container's top, first one at the top. */
function nearest(entries, container) {
	const base = topOf(container) ?? 0;
	let current = 0;
	entries.forEach((entry, i) => {
		const top = topOf(entry.heading) ?? topOf(entry.section);
		if (top !== null && top - base <= EDGE) current = i;
	});
	return current;
}

/** Build (or rebuild) the index inside a mounted settings form. Idempotent. */
export function mountIndex(form) {
	if (!form) return null;
	form.__settingsIndex?.destroy();
	findNav(form)?.remove?.();

	const entries = sectionsOf(form);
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

	function activate(index) {
		const entry = entries[index];
		if (!entry) return;
		const options = { block: "start" };
		const win = typeof window === "undefined" ? null : window;
		if (!win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches) options.behavior = "smooth";
		entry.section.scrollIntoView?.(options);
		entry.heading.tabIndex = -1;
		entry.heading.focus?.({ preventScroll: true });
		mark(index);
	}

	const win = typeof window === "undefined" ? null : window;
	const containerOf = () => form.parentElement || form.parentNode || form;
	function atBottom(container) {
		const height = container?.clientHeight;
		const full = container?.scrollHeight;
		return typeof height === "number" && typeof full === "number" &&
			Number(container?.scrollTop || 0) + height >= full - 1;
	}
	function update() {
		if (!entries.length) return;
		const container = containerOf();
		// At the very top the pane shows the first section; temporary pre-layout
		// rects must never make a lower section win. At the very bottom the last
		// section may be too short to carry its heading past the sticky band.
		if (container?.scrollTop === 0) mark(0);
		else if (atBottom(container)) mark(entries.length - 1);
		else mark(nearest(entries, container));
	}
	function syncOverflow() {
		if (typeof nav.scrollHeight !== "number") return;
		nav.classList?.toggle("is-overflowing", nav.scrollHeight > nav.clientHeight + 1);
	}
	function afterLayout() {
		if (typeof win?.requestAnimationFrame === "function") return win.requestAnimationFrame(update);
		update();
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
	const container = containerOf();
	const onContainer = listen(container, update);
	const onForm = typeof form.addEventListener === "function" && container !== form;
	if (onForm) form.addEventListener("scroll", update, { passive: true });
	if (win?.addEventListener) win.addEventListener("resize", onResize);
	buttons.forEach((button, i) => button.addEventListener?.("click", () => activate(i)));
	// The first section is current as soon as the nav mounts. A hidden or
	// throttled webview may never deliver the rAF that refines it, so mark here.
	mark(0);
	const frame = afterLayout();
	queueMicrotask?.(syncOverflow);

	const controller = {
		entries,
		update,
		/** A programmatic open has no scroll event: mark the requested section directly. */
		select(sectionId) {
			const at = entries.findIndex((entry) =>
				entry.section.id === `section-${sectionId}` ||
				String(entry.label).toLowerCase() === String(sectionId).toLowerCase(),
			);
			if (at >= 0) mark(at);
		},
		destroy() {
			if (onContainer) container.removeEventListener?.("scroll", update);
			if (onForm) form.removeEventListener?.("scroll", update);
			win?.removeEventListener?.("resize", onResize);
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
