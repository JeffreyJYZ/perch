// Wave 93f — pinned-file and todo list states, including designed empty copy.
import { expect, test } from "bun:test";
import { emptyState, fileList, todoList } from "./panes-lists.js";
import { make, textOf } from "./test-dom.js";

const testDoc = () => ({ createElement: (tag) => make(tag) });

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
	const check = (row) => row.children.find((node) => node.className.includes("p-todo-check"));
	expect(check(done).className).toContain("is-checked");
	expect(check(done).attributes["aria-checked"]).toBe("true");
	expect(check(open).className).not.toContain("is-checked");
	expect(check(open).attributes["aria-checked"]).toBe("false");
	expect(done.className).toContain("is-done");
	expect(open.className).not.toContain("is-done");
	expect(textOf(done)).toContain("ship");
});
