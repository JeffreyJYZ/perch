// Settings section index. Entries are read from the live pane, never listed here:
// a section is an `[id^="section-"]` node with an h3 carrying a heading-label class.
// The pane uses `.label` and `.field-label`; both count, nothing is invented.
const INDEX_ID = "settings-index";
const PREFIX = "section-";
const HEAD_TOP = 56; // settings head height; the pane already scroll-pads by this much

function kids(node) {
	return Array.from(node?.children || []);
}

function classes(node) {
	return String(node?.className || "").split(/\s+/).filter(Boolean);
}

function isHeading(node) {
	return String(node?.tagName || "").toLowerCase() === "h3" &&
		classes(node).some((name) => name === "label" || name === "field-label");
}

function headingOf(section) {
	for (const kid of kids(section)) if (isHeading(kid)) return kid;
	for (const kid of kids(section)) {
		const found = headingOf(kid);
		if (found) return found;
	}
	return null;
}

function idOf(node) {
	return node?.id || node?.getAttribute?.("id") || "";
}

function findById(node, id) {
	if (idOf(node) === id) return node;
	for (const kid of kids(node)) {
		const found = findById(kid, id);
		if (found) return found;
	}
	return null;
}

/** Sections with a real heading, in DOM order. No hardcoded section names. */
export function sectionsOf(form) {
	const out = [];
	const walk = (node) => {
		for (const kid of kids(node)) {
			if (typeof idOf(kid) === "string" && idOf(kid).startsWith(PREFIX)) {
				const heading = headingOf(kid);
				if (heading) out.push({ section: kid, heading });
			}
			walk(kid);
		}
	};
	walk(form);
	return out;
}

function prefersReducedMotion() {
	const win = typeof window === "undefined" ? null : window;
	return Boolean(win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function topOf(node) {
	return typeof node?.getBoundingClientRect === "function" ? node.getBoundingClientRect().top : null;
}

function nearest(entries) {
	let current = 0;
	entries.forEach((entry, i) => {
		const top = topOf(entry.heading) ?? topOf(entry.section);
		if (top !== null && top <= HEAD_TOP + 8) current = i;
	});
	return current;
}

/** Build (or rebuild) the index inside a settings form. Idempotent per form. */
export function mountIndex(form) {
	if (!form) return null;
	form.__settingsIndex?.destroy();
	findById(form, INDEX_ID)?.remove?.();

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
		button.setAttribute("aria-controls", section.id);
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
		if (!prefersReducedMotion()) options.behavior = "smooth";
		entry.section.scrollIntoView?.(options);
		entry.heading.tabIndex = -1;
		entry.heading.focus?.({ preventScroll: true });
		mark(index);
	}

	buttons.forEach((button, i) => button.addEventListener?.("click", () => activate(i)));
	function update() {
		if (entries.length) mark(nearest(entries));
	}

	const scroller = form.parentElement || form.parentNode;
	const listening = Boolean(scroller && typeof scroller.addEventListener === "function");
	if (listening) scroller.addEventListener("scroll", update, { passive: true });
	update();

	const controller = {
		entries,
		update,
		destroy() {
			if (listening) scroller.removeEventListener?.("scroll", update);
			findById(form, INDEX_ID)?.remove?.();
			if (form.__settingsIndex === controller) form.__settingsIndex = null;
		},
	};
	form.__settingsIndex = controller;
	return controller;
}
