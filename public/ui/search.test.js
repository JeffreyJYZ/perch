import { expect, test } from "bun:test";
import { query, visibleSegments } from "./search.js";

const tx = (value) => ({ nodeType: 3, nodeValue: value });
function el(tag, children = [], attrs = {}) {
	return {
		nodeType: 1,
		tagName: tag.toUpperCase(),
		childNodes: children,
		children: children.filter((child) => child.nodeType === 1),
		hidden: !!attrs.hidden,
		open: !!attrs.open,
		getAttribute: (key) => attrs[key],
		classList: { contains: (name) => (attrs.className ?? "").split(" ").includes(name) },
	};
}

test("a parenthesis is literal, and matching ignores case", () => {
	expect(query([tx("Call (foo) and (BAR)")], "(").length).toBe(2);
	expect(query([tx("Call (foo)")], "FOO")[0].parts).toEqual([{ node: 0, start: 6, end: 9 }]);
	expect(query([tx("aaaa")], "aa").length).toBe(2); // no overlapping hits
	expect(query([tx("x")], "")).toEqual([]);
	expect(query([], "x")).toEqual([]);
});

test("search reads drawn text, not the markdown source with its markers", () => {
	const rendered = el("p", [el("strong", [tx("bold")]), tx(" (paren)")]);
	const sourceText = "**bold** (paren)";
	const nodes = visibleSegments(rendered);
	expect(nodes.map((node) => node.nodeValue)).toEqual(["bold", " (paren)"]);
	expect(sourceText).toContain("**"); // the source holds markers the page never drew
	expect(query(nodes, "**").length).toBe(0);
	expect(query(nodes, "(").length).toBe(1);
	expect(query(nodes, "bold (paren)").length).toBe(1); // a hit can span inline nodes
});

test("hidden nodes and the empty placeholder are not searchable", () => {
	const root = el("div", [
		el("details", [el("summary", [tx("head")]), el("p", [tx("inside")])]),
		el("p", [tx("placeholder")], { className: "tr-empty" }),
		el("p", [tx("gone")], { hidden: true }),
		el("p", [tx("quiet")], { "aria-hidden": "true" }),
	]);
	const nodes = visibleSegments(root);
	expect(nodes.map((node) => node.nodeValue)).toEqual(["head"]);
	expect(query(nodes, "inside").length).toBe(0);
	expect(query(nodes, "head").length).toBe(1);
});

test("parts map back to their own text node and offsets", () => {
	const nodes = [tx("one "), tx("TWO"), tx(" three")];
	const [hit] = query(nodes, "two three");
	expect(hit.parts).toEqual([
		{ node: 1, start: 0, end: 3 },
		{ node: 2, start: 0, end: 6 },
	]);
});
