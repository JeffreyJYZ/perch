// Shared fake-DOM rig for the wave 93i pane skins. The head is a real node so
// stylesheet insertion is observable across repeated mounts. No app launch.
import { make } from "./test-dom.js";

export function panesHarness() {
	const previous = globalThis.document;
	const head = make("head");
	const body = make("body");
	const doc = {
		createElement: make,
		head,
		body,
		getElementById(id) {
			return head.children.find((node) => node.id === id || node.getAttribute?.("id") === id) ?? null;
		},
		querySelector: () => null,
	};
	globalThis.document = doc;
	const root = make("div");
	body.append(root);
	return {
		doc,
		head,
		body,
		root,
		links: () => head.children.filter((node) => node.tagName === "link"),
		restore() {
			globalThis.document = previous;
		},
	};
}
