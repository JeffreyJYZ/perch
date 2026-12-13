// Wave 93f, pinned-file and todo lists. Empty states are copy plus a quiet hint,
// never a blank box. No colour here; panes.css supplies the skin.

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	node.className = cls;
	if (text !== undefined) node.textContent = String(text);
	return node;
}

export function emptyState(doc, copy, hint) {
	const root = el(doc, "div", "p-empty");
	root.append(el(doc, "span", "p-empty-copy", copy), el(doc, "span", "p-empty-hint", hint));
	return root;
}

export function fileList(doc, files = []) {
	const root = el(doc, "section", "p-files");
	const head = el(doc, "div", "p-list-head");
	const count = el(doc, "span", "p-list-count", "0");
	head.append(el(doc, "span", "p-label", "Files in context"), count);
	const list = el(doc, "div", "p-files-list");
	const empty = emptyState(doc, "No files pinned.", "Pin a file to keep it in context.");
	root.append(head, list, empty);

	function render(items = []) {
		const rows = items.map((item) => {
			const row = el(doc, "div", "p-file-row");
			const name = typeof item === "string" ? item : item?.name ?? "";
			row.appendChild(el(doc, "span", "p-file-name", name));
			if (typeof item !== "string" && item?.meta) {
				row.appendChild(el(doc, "span", "p-file-meta", item.meta));
			}
			return row;
		});
		list.replaceChildren(...rows);
		empty.hidden = rows.length > 0;
		count.textContent = String(rows.length);
	}
	render(files);
	return { root, head, list, empty, count, render };
}

export function todoList(doc, todos = []) {
	const root = el(doc, "section", "p-todo");
	const head = el(doc, "div", "p-list-head");
	const count = el(doc, "span", "p-list-count", "0");
	head.append(el(doc, "span", "p-label", "Todos"), count);
	const list = el(doc, "div", "p-todo-list");
	const empty = emptyState(doc, "No todos.", "Add a todo to track this session.");
	root.append(head, list, empty);

	function render(items = []) {
		const rows = items.map((item) => {
			const done = Boolean(item?.done);
			const row = el(doc, "div", done ? "p-todo-row is-done" : "p-todo-row");
			const check = el(doc, "span", done ? "p-todo-check is-checked" : "p-todo-check", done ? "✓" : "");
			check.setAttribute?.("role", "checkbox");
			check.setAttribute?.("aria-checked", String(done));
			// One inline line box: WebKit draws the decoration per wrapped line, never
			// one centred rule across the whole label block. Both states share this shape.
			const label = el(doc, "span", "p-todo-label");
			const line = el(doc, "span", "p-todo-line", item?.text ?? "");
			label.appendChild(line);
			row.append(check, label);
			return row;
		});
		list.replaceChildren(...rows);
		empty.hidden = rows.length > 0;
		count.textContent = String(rows.length);
	}
	render(todos);
	return { root, head, list, empty, count, render };
}
