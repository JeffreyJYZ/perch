import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { ensureTranscriptStyles, renderTranscript, stylesheet } from "./transcript-skin.js";
import { skinHarness } from "./transcript-skin.harness.js";

test("ensureTranscriptStyles appends one id'd link and is idempotent", () => {
	const h = skinHarness();
	try {
		expect(ensureTranscriptStyles(h.doc)).toBe(true);
		expect(ensureTranscriptStyles(h.doc)).toBe(false);
		const links = h.links();
		expect(links.length).toBe(1);
		expect(links[0].id).toBe(stylesheet.id);
		expect(links[0].getAttribute("rel")).toBe("stylesheet");
		expect(links[0].getAttribute("href")).toBe(stylesheet.href);
	} finally {
		h.restore();
	}
});

test("two mounts leave a single stylesheet link in head", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "user", text: "one" }]);
		renderTranscript(h.root, [{ kind: "assistant", text: "two" }]);
		const links = h.links();
		expect(links.length).toBe(1);
		expect(links.filter((node) => node.id === "perch-transcript-css").length).toBe(1);
	} finally {
		h.restore();
	}
});

test("the link is inserted before the first row is built", () => {
	const h = skinHarness();
	const tags = [];
	h.doc.createElement = (tag) => {
		tags.push(tag);
		return make(tag);
	};
	try {
		renderTranscript(h.root, [{ kind: "user", text: "hello" }]);
		expect(tags[0]).toBe("link");
		expect(tags.slice(1)).not.toContain("link");
	} finally {
		h.restore();
	}
});

test("an existing static stylesheet link suppresses the injected one", () => {
	const h = skinHarness();
	const staticLink = make("link");
	staticLink.setAttribute("rel", "stylesheet");
	staticLink.setAttribute("href", "/ui/transcript.css");
	h.head.append(staticLink);
	try {
		expect(ensureTranscriptStyles(h.doc)).toBe(false);
		expect(h.links().length).toBe(1);
		expect(h.doc.getElementById("perch-transcript-css")).toBeNull();
	} finally {
		h.restore();
	}
});
