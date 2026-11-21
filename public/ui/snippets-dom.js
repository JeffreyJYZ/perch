// DOM scaffold for the snippets picker. Self-injects the stylesheet and puts the
// footer button beside Attach, like goal-line/todo-pill, so index.html stays untouched.

const LINK_ID = "snippets-picker-styles";
export const SAVE_LABEL = "Save draft as snippet…";

export function doc(root) {
	return root?.ownerDocument ?? globalThis.document;
}

function ensureStyles(document) {
	if (!document?.head || !document.createElement) return;
	if (typeof document.getElementById === "function" && document.getElementById(LINK_ID)) return;
	const link = document.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/snippets-picker.css";
	document.head.append(link);
}

export function el(document, tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

export function byId(node, id) {
	if (!node) return null;
	if (node.id === id) return node;
	for (const kid of node.children ?? []) {
		const hit = byId(kid, id);
		if (hit) return hit;
	}
	return null;
}

function insertBefore(parent, node, ref) {
	if (typeof parent.insertBefore === "function") {
		parent.insertBefore(node, ref);
		return;
	}
	const kids = parent.children ?? [];
	const at = kids.indexOf(ref);
	kids.splice(at < 0 ? kids.length : at, 0, node);
	parent.children = kids;
}

/** The button and native dialog, built once; behaviour lives in snippets.js. */
export function build(document, root) {
	ensureStyles(document);
	const foot = byId(root, "attach")?.parentNode ?? null;
	const button = el(document, "button", "composer-attach composer-snippets", "Snippets");
	button.type = "button";
	button.title = "Insert a saved prompt snippet";
	button.setAttribute?.("aria-haspopup", "dialog");
	button.setAttribute?.("aria-expanded", "false");
	if (foot) insertBefore(foot, button, byId(root, "hint"));
	else root?.append?.(button);

	const dialog = el(document, "dialog", "snippets-dialog");
	const heading = el(document, "h2", "eyebrow", "Snippets");
	heading.id = "snippets-title";
	dialog.setAttribute?.("aria-labelledby", heading.id);
	const list = el(document, "div", "snippets-list");
	list.setAttribute?.("role", "listbox");
	list.setAttribute?.("aria-label", "Saved snippets");
	const save = el(document, "button", "snippets-save", SAVE_LABEL);
	save.type = "button";
	const saveRow = el(document, "div", "snippets-save-row");
	const name = el(document, "input", "snippets-name");
	name.type = "text";
	name.placeholder = "Snippet name";
	name.setAttribute?.("aria-label", "Snippet name");
	const confirm = el(document, "button", "snippets-confirm", "Save");
	confirm.type = "button";
	saveRow.append(name, confirm);
	saveRow.hidden = true;
	dialog.append(heading, list, save, saveRow);
	root?.append?.(dialog);

	return { button, dialog, list, save, saveRow, name, confirm, noteNode: byId(root, "composer-note") };
}
