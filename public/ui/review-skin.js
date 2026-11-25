// Wave 93i review skin. Owns one stylesheet link (perch-review-css) and draws
// file rows with the transcript's own diff renderer, so a review row and the
// transcript row for the same file share tint, glyph and hunk colour.
import { diffBlock } from "./transcript-skin-rows.js";

export const STYLE_ID = "perch-review-css";
export const STYLE_HREF = "/ui/review.css";
export const stylesheet = { id: STYLE_ID, href: STYLE_HREF };

function hrefOf(node) {
	return String(node?.getAttribute?.("href") ?? node?.href ?? "");
}

/** Append the skin link once; the href guard also catches a static index link. */
export function ensureReviewStyles(doc = globalThis.document) {
	if (!doc?.head || !doc.createElement) return false;
	const head = doc.head;
	for (const node of head.children ?? []) {
		if (node?.id === STYLE_ID || hrefOf(node).endsWith(STYLE_HREF)) return false;
	}
	if (typeof doc.getElementById === "function" && doc.getElementById(STYLE_ID)) return false;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = STYLE_HREF;
	link.setAttribute?.("id", STYLE_ID);
	link.setAttribute?.("rel", "stylesheet");
	link.setAttribute?.("href", STYLE_HREF);
	if (typeof head.append === "function") head.append(link);
	else head.appendChild(link);
	return true;
}

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

/** Counts reuse the transcript's add/delete spans, so the palette cannot drift. */
function counts(diff) {
	let add = 0;
	let del = 0;
	for (const line of String(diff ?? "").split("\n")) {
		if (line.startsWith("+++") || line.startsWith("---")) continue;
		if (line.startsWith("+")) add += 1;
		else if (line.startsWith("-")) del += 1;
	}
	return { add, del };
}

function fileRow(doc, file, state, index) {
	const path = String(file?.path ?? "");
	const diff = String(file?.diff ?? "");
	const { add, del } = counts(diff);
	const row = el(doc, "details", "rv-file");
	const head = el(doc, "summary", "rv-file-head");
	const headBox = el(doc, "span", "rv-file-head-text");
	headBox.append(el(doc, "span", "rv-file-path", path));
	const tally = el(doc, "span", "rv-tally");
	tally.append(
		el(doc, "span", "trs-add-count", `+${add}`),
		el(doc, "span", "trs-del-count", `−${del}`),
	);
	headBox.append(tally);
	head.append(headBox);
	const actions = el(doc, "span", "rv-file-actions");
	const accept = el(doc, "button", "rv-accept", "Accept");
	const reject = el(doc, "button", "rv-reject", "Reject");
	accept.type = reject.type = "button";
	accept.setAttribute?.("aria-label", `Accept changes in ${path}`);
	reject.setAttribute?.("aria-label", `Reject changes in ${path}`);
	accept.addEventListener?.("click", () => state.onAccept?.(path, index));
	reject.addEventListener?.("click", () => state.onReject?.(path, index));
	actions.append(accept, reject);
	head.append(actions);
	const body = el(doc, "div", "rv-diff");
	body.append(diffBlock({ path, diff, added: add, removed: del }, doc));
	row.append(head, body);
	return row;
}

function note(doc, cls, text, hint, action, onOpen) {
	const box = el(doc, "div", cls);
	box.append(el(doc, "p", "rv-line", text));
	if (hint) box.append(el(doc, "p", "rv-hint", hint));
	if (action) {
		const button = el(doc, "button", "rv-action", action);
		button.type = "button";
		button.addEventListener?.("click", () => {
			void Promise.resolve(onOpen?.()).catch(() => {});
		});
		box.append(button);
	}
	return box;
}

/**
 * Draw a review surface. The stylesheet is registered before the first row, and
 * an empty file list or a refusal is a designed state, never a blank box.
 */
export function renderReview(root, state = {}, doc = root?.ownerDocument) {
	if (!root) return null;
	doc ??= globalThis.document;
	ensureReviewStyles(doc);
	root.classList?.add("rv-root");
	const files = Array.isArray(state.files) ? state.files : [];
	if (state.loading) {
		root.replaceChildren(note(doc, "rv-loading", "Loading diff…", "", ""));
		return root;
	}
	if (!files.length) {
		const cls = state.reason ? "rv-refusal" : "rv-empty";
		const line = state.reason || "No changes in this session yet. Run a turn to see changes here.";
		const hint = state.reason ? "Open a session or run another turn to review." : "Review appears here after a turn writes files.";
		root.replaceChildren(note(doc, cls, line, hint, "Open a session", state.onOpen));
		return root;
	}
	root.replaceChildren(...files.map((file, index) => fileRow(doc, file, state, index)));
	return root;
}

export function mount(root, ctx) {
	const draw = () => {
		const state = ctx?.state?.get?.() ?? ctx?.state ?? {};
		const withOpen = { ...state, onOpen: state.onOpen ?? (() => ctx?.invoke?.("session.new", {})) };
		return renderReview(root, withOpen, root?.ownerDocument ?? globalThis.document);
	};
	const view = draw();
	ctx?.subscribe?.(draw);
	return view;
}
