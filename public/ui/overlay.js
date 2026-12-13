// Wave 93f, overlay shell and dialog frames. The backdrop is a sibling of the
// panel: it dims, never blurs or gradients. Colour only through --p- tokens.

export const OVERLAY_LINK = "perch-overlay-css";

export const DIALOGS = {
	palette: { title: "Command palette", empty: "No commands found.", hint: "Try a different search." },
	model: { title: "Choose a model", empty: "No models available.", hint: "Check your provider connection." },
	folder: { title: "Choose a project", empty: "No projects found.", hint: "Choose a project to get started." },
	details: { title: "Session details", empty: "No details yet.", hint: "Details appear once the session starts." },
	cheat: { title: "Keyboard shortcuts", empty: "No shortcuts listed.", hint: "Shortcuts load with the keymap." },
	digest: { title: "Digest", empty: "Nothing to digest.", hint: "Runs appear here after a session ends." },
	notes: { title: "Notes", empty: "No notes yet.", hint: "Write a note to keep it with this session." },
	quickopen: { title: "Quick open", empty: "No matching files.", hint: "Type a path to filter files." },
};

function linkStyles(doc) {
	const head = doc?.head;
	if (!head) return;
	// head.children is an HTMLCollection: iterable, but without Array's `some`.
	const found = Array.from(head.children || []).some(
		(node) => node.id === OVERLAY_LINK || node.attributes?.id === OVERLAY_LINK,
	);
	if (found) return;
	const link = doc.createElement("link");
	link.setAttribute("id", OVERLAY_LINK);
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/overlay.css");
	head.appendChild(link);
}

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	node.className = cls;
	if (text !== undefined) node.textContent = String(text);
	return node;
}

export function cycleFocus(nodes, current, shift = false) {
	if (!nodes.length) return null;
	const at = nodes.indexOf(current);
	if (at < 0) return shift ? nodes[nodes.length - 1] : nodes[0];
	const next = shift ? at - 1 : at + 1;
	return nodes[(next + nodes.length) % nodes.length];
}

function emptyState(doc, copy, hint) {
	const root = el(doc, "div", "p-empty");
	root.append(el(doc, "span", "p-empty-copy", copy), el(doc, "span", "p-empty-hint", hint));
	return root;
}

export function createOverlay(doc = globalThis.document, options = {}) {
	linkStyles(doc);
	const title = options.title ?? "Dialog";
	const root = el(doc, "div", "p-overlay");
	root.hidden = true;
	const backdrop = el(doc, "div", "p-backdrop");
	const panel = el(doc, "div", "p-panel");
	panel.setAttribute?.("role", "dialog");
	panel.setAttribute?.("aria-modal", "true");
	panel.setAttribute?.("aria-label", title);

	const head = el(doc, "header", "p-panel-head");
	const heading = el(doc, "span", "p-panel-title", title);
	const closeButton = el(doc, "button", "p-close", "×");
	closeButton.setAttribute?.("type", "button");
	closeButton.setAttribute?.("aria-label", "Close");
	head.append(heading, closeButton);
	const body = el(doc, "div", "p-panel-body");
	const foot = el(doc, "footer", "p-panel-foot");
	panel.append(head, body, foot);
	root.append(backdrop, panel);

	const focusables = [closeButton];
	let previous = null;
	function open() {
		previous = doc.activeElement ?? null;
		root.hidden = false;
		focusables[0]?.focus?.();
	}
	function close() {
		root.hidden = true;
		previous?.focus?.();
	}
	function keydown(event = {}) {
		if (event.key === "Escape") {
			close();
			return true;
		}
		if (event.key === "Tab") {
			const next = cycleFocus(focusables, doc.activeElement, Boolean(event.shiftKey));
			next?.focus?.();
			return true;
		}
		return false;
	}
	closeButton.addEventListener?.("click", close);
	backdrop.addEventListener?.("click", close);
	panel.addEventListener?.("keydown", keydown);
	return { root, backdrop, panel, head, heading, body, foot, closeButton, focusables, open, close, keydown };
}

export function createDialog(kind, doc = globalThis.document) {
	const spec = DIALOGS[kind] ?? DIALOGS.palette;
	const shell = createOverlay(doc, { title: spec.title });
	const list = el(doc, "div", "p-list");
	const empty = emptyState(doc, spec.empty, spec.hint);
	shell.body.append(empty, list);

	function setRows(items = []) {
		const rows = items.map((item) => {
			const row = el(doc, "div", "p-row");
			const label = typeof item === "string" ? item : item?.label ?? "";
			row.appendChild(el(doc, "span", "p-row-main", label));
			if (typeof item !== "string" && item?.meta) {
				row.appendChild(el(doc, "span", "p-row-meta", item.meta));
			}
			return row;
		});
		list.replaceChildren(...rows);
		empty.hidden = rows.length > 0;
		return rows;
	}
	return { ...shell, kind, list, empty, setRows };
}
