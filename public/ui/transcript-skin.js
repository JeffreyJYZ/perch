// Wave 93e transcript skin entry. Owns the single stylesheet link (id
// perch-transcript-css) and renders the transcript rows before anything else.
// No index.html edit: the link is appended to <head> on first render, once.
import { codeBlock, diffBlock, emptyState, errorBlock, loadingState, thinkingRow, toolRow, turnRow } from "./transcript-skin-rows.js";

const STYLE_ID = "perch-transcript-css";
const STYLE_HREF = "/ui/transcript.css";

export const stylesheet = { id: STYLE_ID, href: STYLE_HREF };

function hrefOf(node) {
	return String(node?.getAttribute?.("href") ?? node?.href ?? "");
}

/**
 * Append the skin stylesheet once. The id guard covers bare test DOMs; the href
 * guard covers the real app, where index.html already links transcript.css.
 * Returns true only when this call inserted the link.
 */
export function ensureTranscriptStyles(doc = globalThis.document) {
	if (!doc?.head || !doc.createElement) return false;
	const head = doc.head;
	const kids = head.children ?? [];
	for (const node of kids) {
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

function findByClass(node, cls) {
	if (!node) return null;
	if (String(node.className ?? "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children ?? []) {
		const hit = findByClass(kid, cls);
		if (hit) return hit;
	}
	return null;
}

const BUILDERS = {
	user: turnRow,
	assistant: turnRow,
	tool: toolRow,
	code: codeBlock,
	read: codeBlock,
	diff: diffBlock,
	thinking: thinkingRow,
	error: errorBlock,
};

function rowFor(item, doc) {
	const build = BUILDERS[item?.kind];
	if (build) return build(item, doc);
	const fallback = doc.createElement("div");
	fallback.className = "trs-row trs-note";
	fallback.textContent = String(item?.text ?? "");
	return fallback;
}

function markStreaming(row, item, doc) {
	if (!item?.streaming || !row?.append) return;
	row.classList?.add("is-streaming");
	const prose = findByClass(row, "trs-prose") ?? findByClass(row, "trs-thinking-text");
	const caret = doc.createElement("span");
	caret.className = "trs-caret";
	caret.setAttribute?.("aria-hidden", "true");
	(prose ?? row).append(caret);
}

/**
 * Render one transcript. The stylesheet is registered before the first row is
 * built, so a viewer never sees an unstyled frame. `opts.loading` wins over
 * items; an empty list draws the designed empty state.
 */
export function renderTranscript(root, items, opts = {}) {
	if (!root) return null;
	const doc = root.ownerDocument ?? globalThis.document;
	ensureTranscriptStyles(doc);
	root.classList?.add("trs-root");
	if (opts.loading) {
		root.replaceChildren(loadingState(doc));
		return root;
	}
	const list = Array.isArray(items) ? items : [];
	if (!list.length) {
		root.replaceChildren(emptyState(doc));
		return root;
	}
	const rows = list.map((item) => {
		const row = rowFor(item, doc);
		markStreaming(row, item, doc);
		return row;
	});
	root.replaceChildren(...rows);
	return root;
}

/** Mount alias used by hosts that expect the page's `mount(root, ctx)` shape. */
export function mount(root, ctx) {
	function draw() {
		const state = ctx?.state?.get?.() ?? ctx?.state ?? {};
		return renderTranscript(root, state.items, { loading: state.loading });
	}
	const view = draw();
	ctx?.subscribe?.(draw);
	return view;
}
