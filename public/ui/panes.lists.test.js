// Wave 93f/y — pinned-file and todo list states, including designed empty copy
// and the per-line strikethrough on a done item that wraps.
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

test("a done two-line todo strikes each line box, never the wrapper", () => {
	const text = "Fold cache reads into the prompt total";
	const [done, open] = todoList(testDoc(), [
		{ text, done: true },
		{ text, done: false },
	]).list.children;
	expect(parts(done).line.className).toBe("p-todo-line");
	expect(parts(open).line.className).toBe("p-todo-line");
	expect(textOf(parts(done).line)).toBe(text);
	expect(rule(".p-todo-row.is-done .p-todo-label")).not.toContain("line-through");
	expect(rule(".p-todo-row.is-done .p-todo-line")).toContain("text-decoration: line-through");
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
	// flex-start pins both children to the row's content top: check top == first line top.
	expect(rule(".p-todo-row")).toContain("align-items: flex-start");
	expect(rule(".p-todo-check")).not.toContain("margin-block-start");
	expect(rule(".p-todo-check")).toContain("block-size: var(--p-row-sm)");
	expect(rule(".p-todo-label")).toContain("var(--p-type-sm-line)");
	expect(parts(done).check.parent).toBe(done);
	expect(parts(done).line.parent).toBe(parts(done).label);
	expect(done.children[0]).toBe(parts(done).check);
	expect(done.children[1]).toBe(parts(done).label);
});
