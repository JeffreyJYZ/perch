// Shared fake-DOM rig for the transcript-skin tests. The head is a real node
// from test-dom.js, so link insertion is observable across repeated mounts.
import { make } from "./test-dom.js";

export function skinHarness() {
	const previous = globalThis.document;
	const head = make("head");
	const doc = {
		createElement: make,
		head,
		getElementById(id) {
			return head.children.find((node) => node.id === id || node.getAttribute?.("id") === id) ?? null;
		},
	};
	globalThis.document = doc;
	const root = make("div");
	return {
		doc,
		head,
		root,
		links: () => head.children.filter((node) => node.tagName === "link"),
		restore() {
			globalThis.document = previous;
		},
	};
}
