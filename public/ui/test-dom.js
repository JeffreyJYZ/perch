// Minimal DOM for page-unit tests. No jsdom, no network; just the surface the
// page modules touch (append/replace, attributes, classes, events).
export function make(tag) {
	const node = {
		tagName: tag,
		children: [],
		parent: null,
		listeners: {},
		className: "",
		textContent: "",
		hidden: false,
		value: "",
		type: "",
		id: "",
		dataset: {},
		style: {},
		rect: null,
		getBoundingClientRect() {
			return node.rect ?? { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
		},
		attributes: {},
		classList: {
			add(...cs) {
				const set = new Set(node.className.split(/\s+/).filter(Boolean));
				for (const c of cs) set.add(c);
				node.className = [...set].join(" ");
			},
			remove(...cs) {
				const set = new Set(node.className.split(/\s+/).filter(Boolean));
				for (const c of cs) set.delete(c);
				node.className = [...set].join(" ");
			},
			contains(c) {
				return node.className.split(/\s+/).includes(c);
			},
			toggle(c, force) {
				const set = new Set(node.className.split(/\s+/).filter(Boolean));
				const want = force === undefined ? !set.has(c) : Boolean(force);
				if (want) set.add(c);
				else set.delete(c);
				node.className = [...set].join(" ");
				return want;
			},
		},
		append(...kids) {
			for (const kid of kids) {
				kid.parent = this;
				this.children.push(kid);
			}
		},
		appendChild(kid) {
			this.append(kid);
			return kid;
		},
		insertBefore(kid, ref) {
			const at = this.children.indexOf(ref);
			this.children.splice(at < 0 ? this.children.length : at, 0, kid);
			kid.parent = this;
			return kid;
		},
		replaceChildren(...kids) {
			for (const kid of this.children) kid.parent = null;
			this.children = [];
			this.textContent = "";
			this.append(...kids);
		},
		remove() {
			if (!this.parent) return;
			const at = this.parent.children.indexOf(this);
			if (at >= 0) this.parent.children.splice(at, 1);
			this.parent = null;
		},
		setAttribute(key, value) {
			this.attributes[key] = String(value);
			if (key === "id") this.id = String(value);
		},
		removeAttribute(key) {
			delete this.attributes[key];
		},
		getAttribute(key) {
			return this.attributes[key];
		},
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		},
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) {
				fn({ preventDefault() {}, stopPropagation() {}, ...event });
			}
		},
		click() {
			this.fire("click");
		},
		focus() {
			this.focused = true;
		},
	};
	return node;
}

export function textOf(node) {
	let out = node.textContent || "";
	for (const kid of node.children || []) out += textOf(kid);
	return out;
}

export function has(node, cls) {
	return (node.className || "").split(/\s+/).includes(cls);
}

export function find(node, cls) {
	if (has(node, cls)) return node;
	for (const kid of node.children || []) {
		const hit = find(kid, cls);
		if (hit) return hit;
	}
	return null;
}

export function all(node, cls) {
	const out = has(node, cls) ? [node] : [];
	for (const kid of node.children || []) out.push(...all(kid, cls));
	return out;
}

/** A text node: `textOf` reads its textContent, and appending it keeps the exact string. */
export function textNode(text) {
	const node = make("#text");
	node.textContent = String(text);
	return node;
}
