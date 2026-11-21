import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

function harness(settings = {}) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const root = make("div");
	globalThis.document = {
		documentElement: make("html"),
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	globalThis.window = {};
	const ctx = {
		state: {
			settings: {
				baseUrl: "https://x.test/v1",
				model: "saved/model",
				theme: "dark",
				keyStored: false,
				...settings,
			},
		},
		subscribe() {},
		async command() {},
	};
	mount(root, ctx);
	return {
		root,
		form: () => root.children[0],
		byAria(label) {
			const walk = (node) => {
				if (node.getAttribute?.("aria-label") === label) return node;
				for (const kid of node.children ?? []) {
					const hit = walk(kid);
					if (hit) return hit;
				}
				return null;
			};
			return walk(root);
		},
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

test("the body has no second Settings heading and the font shows 14 when unset", () => {
	const h = harness();
	try {
		const headings = h.form().children.filter((n) => n.tagName === "H2");
		expect(headings.map((n) => n.textContent)).toEqual([]);
		expect(h.byAria("Font size (10–20)").value).toBe("14");
	} finally {
		h.restore();
	}
});

test("a saved font size is the value shown in the field", () => {
	const h = harness({ fontSize: 18 });
	try {
		expect(h.byAria("Font size (10–20)").value).toBe("18");
	} finally {
		h.restore();
	}
});
