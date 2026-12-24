// One chrome for every dialog: a sentence-case title row, one 28px Close at the top
// right, and one body inset. Modules build the head through dialogHead so a dialog
// can never invent its own close placement.
const LINK_ID = "dialog-chrome-styles";

export function ensureDialogChrome(doc = globalThis.document) {
	if (!doc?.head || !doc.createElement) return;
	if (typeof doc.getElementById === "function" && doc.getElementById(LINK_ID)) return;
	const link = doc.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/dialog-chrome.css";
	doc.head.append(link);
}

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}

/**
 * The shared head row. The caller wires `close` to its own dismissal; the button
 * carries the icon and the accessible name so no dialog shows the word Close.
 */
export function dialogHead(doc, title, id, onClose) {
	const head = el(doc, "div", "p-dialog-head");
	const heading = el(doc, "h2", "p-dialog-title", title);
	heading.id = id;
	const close = el(doc, "button", "p-dialog-close", "×");
	close.type = "button";
	close.setAttribute("aria-label", "Close");
	if (onClose) close.addEventListener("click", onClose);
	head.append(heading, close);
	return { head, title: heading, close };
}
