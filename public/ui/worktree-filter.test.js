import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { filterRows, matches, mountWorktreeFilter } from "./worktree-filter.js";

const rows = [
	{ path: "/repo/alpha", title: "Login work", branch: "feature/a" },
	{ path: "/repo/beta", title: "Billing", branch: "main" },
];

test("an empty query keeps every row and a clear restores the full list", () => {
	expect(filterRows(rows, "")).toEqual(rows);
	expect(filterRows(rows, "   ")).toEqual(rows);
	expect(filterRows(rows, "alpha")).toHaveLength(1);
	expect(filterRows(rows, "")).toHaveLength(2);
});

test("path, title and branch match case-insensitively", () => {
	expect(matches(rows[0], "ALPHA")).toBe(true);
	expect(matches(rows[0], "login")).toBe(true);
	expect(matches(rows[0], "FEATURE/A")).toBe(true);
	expect(matches(rows[1], "alpha")).toBe(false);
});

test("the field is hidden with one row and shown with two", () => {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const seen = [];
		const field = mountWorktreeFilter((value) => seen.push(value));
		const input = field.element.children[0].children[0];
		expect(field.element.hidden).toBe(true);
		field.render(1);
		expect(field.element.hidden).toBe(true);
		field.render(2);
		expect(field.element.hidden).toBe(false);
		input.value = "alpha";
		input.fire("input");
		expect(seen).toEqual(["alpha"]);
		expect(field.value()).toBe("alpha");
	} finally {
		globalThis.document = savedDocument;
	}
});
