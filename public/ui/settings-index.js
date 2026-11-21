// Settings section index. Entries are read from the mounted pane, never listed here.
// Real section roots are the form's direct children that are a <section>, carry
// `section-*`, or end in `-pane`; each root contributes its first heading plus any
// h3 subheading, in DOM order. Provider and Model are label-headed roots.
const INDEX_ID = "settings-index";
const PREFIX = "section-";
const EDGE = 8; // container top + a few pixels counts as "at the top"

function kids(node) {
	return Array.from(node?.children || []);
}

function classes(node) {
	return String(node?.className || "").split(/\s+/).filter(Boolean);
}

function idOf(node) {
	return node?.id || node?.getAttribute?.("id") || "";
}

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

/** One entry per real section heading, in DOM order. */
export function sectionsOf(form) {
	const out = [];
	for (const child of kids(form)) {
		if (!isSectionRoot(child)) continue;
		for (const heading of headingsOf(child)) out.push({ section: child, heading });
	}
	return out;
}

function topOf(node) {
	return typeof node?.getBoundingClientRect === "function" ? node.getBoundingClientRect().top : null;
}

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

	const buttons = entries.map(({ section, heading }) => {
		const item = document.createElement("li");
		item.className = "settings-index-item";
		const button = document.createElement("button");
		button.type = "button";
		button.className = "settings-index-link";
		button.textContent = heading.textContent || "";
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

	const container = form.parentElement || form.parentNode || form;
	function update() {
		if (entries.length) mark(nearest(entries, container));
	}
	function syncOverflow() {
		if (typeof nav.scrollHeight !== "number") return;
		nav.classList?.toggle("is-overflowing", nav.scrollHeight > nav.clientHeight + 1);
	}
	const win = typeof window === "undefined" ? null : window;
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
	if (win?.addEventListener) win.addEventListener("resize", syncOverflow);
	buttons.forEach((button, i) => button.addEventListener?.("click", () => activate(i)));
	update();
	queueMicrotask?.(syncOverflow);

	const controller = {
		entries,
		update,
		destroy() {
			if (onContainer) container.removeEventListener?.("scroll", update);
			if (onForm) form.removeEventListener?.("scroll", update);
			win?.removeEventListener?.("resize", syncOverflow);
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
