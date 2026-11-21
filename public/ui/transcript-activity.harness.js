// Shared page-unit DOM for the activity row. Nodes expose parentNode, not `parent`, so a
// removal bug that only shows in a real browser cannot hide behind the simpler test DOM.
import { find, make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

function browserLike(tag) {
	const node = make(tag);
	let owner = null;
	Object.defineProperty(node, "parent", {
		configurable: true,
		get: () => undefined, // real DOM has no `parent` property
		set: (value) => { owner = value; },
	});
	Object.defineProperty(node, "parentNode", { configurable: true, get: () => owner });
	node.remove = () => {
		if (!owner) return;
		const at = owner.children.indexOf(node);
		if (at >= 0) owner.children.splice(at, 1);
		owner = null;
	};
	return node;
}

export function harness({ reduce = false } = {}) {
	const previousDoc = globalThis.document;
	const previousMatch = globalThis.matchMedia;
	globalThis.document = {
		createElement: browserLike,
		createTextNode(value) {
			const node = browserLike("text");
			node.textContent = value;
			return node;
		},
		documentElement: browserLike("html"),
	};
	globalThis.matchMedia = (query) => ({ matches: reduce && query.includes("prefers-reduced-motion") });
	const ctx = {
		subs: new Set(),
		subscribe(fn) {
			this.subs.add(fn);
			return () => this.subs.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(this.subs)) fn(keys);
		},
	};
	const state = mountState({}, ctx);
	const root = browserLike("div");
	root.clientHeight = 500;
	root.scrollHeight = 600;
	root.scrollTop = 100;
	const view = mountTranscript(root, ctx);
	return {
		root,
		state,
		view,
		row: () => find(root, "tr-activity"),
		anchor: () => find(root, "tr-follow-anchor"),
		restore() {
			globalThis.document = previousDoc;
			globalThis.matchMedia = previousMatch;
		},
	};
}
