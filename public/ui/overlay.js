// Wave 93f, overlay shell and dialog frames. The backdrop is a sibling of the
// panel: it dims, never blurs or gradients. Colour only through --p- tokens.

export const OVERLAY_LINK = "perch-overlay-css";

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
