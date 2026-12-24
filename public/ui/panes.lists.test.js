// Wave 93f/y, pinned-file and todo list states, including designed empty copy
// and the done treatment on an item that wraps: checked box plus dim, no strike.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { emptyState, fileList, todoList } from "./panes-lists.js";
import { make, textOf } from "./test-dom.js";

const testDoc = () => ({ createElement: (tag) => make(tag) });
const CSS = readFileSync(new URL("./panes.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at, `missing rule ${selector}`).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};
const parts = (row) => {
	const check = row.children.find((node) => node.className.includes("p-todo-check"));
	const label = row.children.find((node) => node.className.includes("p-todo-label"));
	return { check, label, line: label.children[0] };
};
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const tokenPx = (name) =>
	Number(TOKENS.match(new RegExp(`${name}: ([^;]+);`))?.[1].match(/([\d.]+)px/)?.[1]);
const declaration = (selector, prop) =>
	rule(selector).match(new RegExp(`\\b${prop}: ([^;]+);`))?.[1]?.trim() ?? "";
const cssPx = (value) =>
	value.includes("var(") ? tokenPx(value.match(/var\((--[\w-]+)\)/)?.[1]) : Number(value.match(/([\d.]+)px/)?.[1]);
/** Boxes from the CSS: row height from row padding, label padding and lines. */
function geometry(lines, done = false) {
	const selector = done && CSS.includes(".p-todo-row.is-done {") ? ".p-todo-row.is-done" : ".p-todo-row";
	const rowPad = cssPx(declaration(selector, "padding-block"));
	const labelPad = cssPx(declaration(".p-todo-label", "padding-block"));
	const line = cssPx(declaration(".p-todo-label", "line-height"));
	const labelHeight = 2 * labelPad + lines * line;
	return {
		contentTop: rowPad,
		contentBottom: rowPad + labelHeight,
		textTop: rowPad + labelPad,
		textBottom: rowPad + labelPad + lines * line,
		height: 2 * rowPad + labelHeight + tokenPx("--p-hairline"),
		labelPad,
	};
}

test("empty lists show one line of copy plus a quiet hint", () => {
	const files = fileList(testDoc(), []);
	expect(textOf(files.empty)).toContain("No files pinned");
	expect(textOf(files.empty)).toContain("Pin a file to keep it in context.");
	expect(files.empty.hidden).toBe(false);
	expect(files.list.children).toHaveLength(0);
	const todo = todoList(testDoc(), []);
	expect(textOf(todo.empty)).toContain("No todos");
	expect(textOf(todo.empty)).toContain("Add a todo to track this session.");
	expect(todo.empty.hidden).toBe(false);
	expect(emptyState(testDoc(), "A", "B").children).toHaveLength(2);
});

test("rows replace the empty state and count themselves", () => {
	const files = fileList(testDoc(), ["a.ts", "b.ts"]);
	expect(files.empty.hidden).toBe(true);
	expect(files.list.children).toHaveLength(2);
	expect(files.count.textContent).toBe("2");
	expect(textOf(files.list.children[0])).toContain("a.ts");
	files.render([]);
	expect(files.empty.hidden).toBe(false);
	expect(files.count.textContent).toBe("0");
});

test("todo rows render checked and unchecked state", () => {
	const todo = todoList(testDoc(), [
		{ text: "ship", done: true },
		{ text: "test", done: false },
	]);
	const [done, open] = todo.list.children;
	expect(parts(done).check.className).toContain("is-checked");
	expect(parts(done).check.attributes["aria-checked"]).toBe("true");
	expect(parts(open).check.className).not.toContain("is-checked");
	expect(parts(open).check.attributes["aria-checked"]).toBe("false");
	expect(done.className).toContain("is-done");
	expect(open.className).not.toContain("is-done");
	expect(textOf(done)).toContain("ship");
});

test("a done two-line todo reads done through the check and the dim, never a strike", () => {
	const text = "Fold cache reads into the prompt total";
	const [done, open] = todoList(testDoc(), [
		{ text, done: true },
		{ text, done: false },
	]).list.children;
	expect(parts(done).line.className).toBe("p-todo-line");
	expect(parts(open).line.className).toBe("p-todo-line");
	expect(textOf(parts(done).line)).toBe(text);
	expect(CSS).not.toContain("line-through");
	expect(rule(".p-todo-row.is-done .p-todo-label")).toContain("color: var(--p-fg-3)");
	expect(rule(".p-todo-row.is-done .p-todo-label")).not.toContain("text-decoration");
	expect(rule(".p-todo-line")).toContain("display: inline");
	expect(rule(".p-todo-line")).toContain("line-height: inherit");
});

test("checked and unchecked rows share height; checkbox aligns to the first line", () => {
	const text = "Fold cache reads into the prompt total";
	const [done, open] = todoList(testDoc(), [
		{ text, done: true },
		{ text, done: false },
	]).list.children;
	expect(rule(".p-todo-row")).toContain("min-block-size: var(--p-row-sm)");
	expect(CSS).not.toMatch(/\.p-todo-row\.is-done[^{]*\{[^}]*block-size/);
	expect(parts(done).label.className).toBe(parts(open).label.className);
	// The check's top inset equals the label's: it aligns to the first line box, not the border.
	expect(rule(".p-todo-row")).toContain("align-items: flex-start");
	expect(declaration(".p-todo-check", "margin-block-start")).toBe(
		declaration(".p-todo-label", "padding-block-start") || declaration(".p-todo-label", "padding-block"),
	);
	expect(rule(".p-todo-check")).toContain("block-size: var(--p-row-sm)");
	expect(rule(".p-todo-label")).toContain("var(--p-type-sm-line)");
	expect(parts(done).check.parent).toBe(done);
	expect(parts(done).line.parent).toBe(parts(done).label);
	expect(done.children[0]).toBe(parts(done).check);
	expect(done.children[1]).toBe(parts(done).label);
});

test("a done two-line todo keeps the open row's height", () => {
	const box = geometry(2, true);
	const open = geometry(2, false);
	// Label padding insets the text from the row box on both sides.
	expect(box.textTop).toBeGreaterThan(box.contentTop);
	expect(box.contentBottom - box.textBottom).toBe(box.labelPad);
	expect(rule(".p-todo-row")).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	// Equal line counts, equal total height; done adds no vertical geometry of its own.
	expect(box.height).toBe(open.height);
	expect(CSS).not.toMatch(/\.p-todo-row\.is-done\s*\{[^}]*(?:padding|margin|block-size|border)/);
	expect(parts(todoList(testDoc(), [{ text: "x", done: true }]).list.children[0]).label.className)
		.toBe(parts(todoList(testDoc(), [{ text: "x", done: false }]).list.children[0]).label.className);
});

test("no box in a done row carries a decoration", () => {
	// Done is check plus dim only: neither the wrapper nor the inline text holder
	// may draw a line through the words, on any wrapped line.
	expect(rule(".p-todo-line")).toContain("display: inline");
	expect(rule(".p-todo-row.is-done .p-todo-label")).not.toContain("text-decoration");
	expect(CSS).not.toContain("line-through");
	// The wrapper may fill the row (it has to, to know where to wrap) but never gains a width of
	// its own, and the inline never becomes a box that could stretch.
	for (const selector of [".p-todo-label", ".p-todo-line"]) {
		expect(rule(selector)).not.toMatch(/(?:^|;)\s*(?:inline-size|width|block-size|flex-grow|justify-self):/);
	}
	expect(rule(".p-todo-label")).toContain("overflow-wrap: anywhere");
	expect(rule(".p-todo-label")).not.toContain("white-space: nowrap");
});

test("a long done todo wraps undecorated on every line", () => {
	// Wrapping is a layout fact the harness measured (two line boxes). What a unit
	// test can pin is the structure that makes it true: a blockified wrapper that
	// may wrap and a single inline child, with no decoration on either.
	const [done] = todoList(testDoc(), [{ text: "Fold cache reads into the prompt total", done: true }]).list.children;
	expect(parts(done).label.children).toHaveLength(1);
	expect(parts(done).line.className).toBe("p-todo-line");
	expect(rule(".p-todo-line")).toContain("display: inline");
	expect(CSS).not.toContain("text-decoration: line-through");
	// Wrap is allowed and unbounded: no nowrap, no clamp, no single-line truncation.
	for (const selector of [".p-todo-label", ".p-todo-line"]) {
		expect(rule(selector)).not.toMatch(/(?:^|;)\s*(?:white-space:\s*nowrap|text-overflow|overflow:\s*hidden)/);
		expect(rule(selector)).not.toMatch(/(?:^|;)\s*-webkit-line-clamp:/);
	}
	expect(rule(".p-todo-label")).toContain("overflow-wrap: anywhere");
	// Multi-line text must not be turned into a fixed-height box, or the second line clips.
	expect(rule(".p-todo-label")).not.toMatch(/(?:^|;)\s*(?:block-size|height):\s*\d/);
});
