// Wave 109 review geometry: the real pane's title uses the 11px ladder step and
// its close control is a 28px target. The token sheet is linked from the pane.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { createReviewPane } from "./review-pane.js";

const CSS = readFileSync(new URL("./review.css", import.meta.url), "utf8");
const rules = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("review title is an 11px token step, not a 10px one-off", () => {
	expect(rules(".rp-title")).toContain("var(--p-type-micro-size)");
	expect(rules(".rp-title")).toContain("var(--p-type-micro-line)");
	expect(CSS).not.toMatch(/font-size:\s*10px/);
});

test("review close is a 28px hit target from row tokens", () => {
	expect(rules(".rp-close")).toContain("min-width: var(--p-row-sm)");
	expect(rules(".rp-close")).toContain("min-height: var(--p-row-sm)");
});

test("opening the real pane links the token sheet after the old sheet, once", async () => {
	const previous = globalThis.document;
	const head = make("head");
	const body = make("body");
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	const main = make("main");
	main.append(transcript);
	body.append(main);
	const doc = {
		createElement: make,
		head,
		body,
		getElementById: (id) => (id === "transcript" ? transcript : null),
	};
	globalThis.document = doc;
	const pane = createReviewPane({
		ctx: {
			state: { get: () => null },
			subscribe: () => () => {},
			invoke: async () => ({ ok: true, files: [] }),
		},
		doc,
	});
	try {
		await pane.open();
		const links = head.children.filter((node) => node.tagName === "link");
		expect(links.map((node) => node.getAttribute("href"))).toEqual([
			"/ui/review-pane.css",
			"/ui/review.css",
		]);
		expect(head.children.filter((node) => node.id === "perch-review-css")).toHaveLength(1);
		await pane.close();
		await pane.open();
		expect(head.children.filter((node) => node.id === "perch-review-css")).toHaveLength(1);
	} finally {
		globalThis.document = previous;
	}
});
