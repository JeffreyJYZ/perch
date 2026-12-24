// Wave 93i preview/browser skin. Owns the perch-preview-css link and draws the
// frame chrome, empty/loading states and designed refusals (reason + next step +
// one action). The tabs strip that hosts these panes is styled by the same sheet.
export const STYLE_ID = "perch-preview-css";
export const STYLE_HREF = "/ui/preview.css";
export const stylesheet = { id: STYLE_ID, href: STYLE_HREF };

const REFUSALS = {
	"preview-failed": ["The preview panel refused to open.", "Check the address, then try again."],
	"not-implemented": ["This platform has no preview panel.", "Open the address in the browser pane instead."],
	forbidden: ["This window has no preview permission.", "Enable the preview capability, then try again."],
	"bad-origin": ["The address is outside the allowed origins.", "Use an allowed origin, then try again."],
};

/** A refusal is always a sentence and one next step, never a raw error string. */
export function refusalCopy(code) {
	return REFUSALS[String(code ?? "")] ?? [
		"The preview could not be shown.",
		"Check the address and try again.",
	];
}

function hrefOf(node) {
	return String(node?.getAttribute?.("href") ?? node?.href ?? "");
}

export function ensurePreviewStyles(doc = globalThis.document) {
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

function refusal(doc, code, label) {
	const [reason, next] = refusalCopy(code);
	const box = el(doc, "div", "pv-refusal");
	const reasonEl = el(doc, "p", "pv-refusal-reason", reason);
	reasonEl.dataset.code = String(code ?? "");
	box.append(reasonEl, el(doc, "p", "pv-refusal-next", next));
	const action = el(doc, "button", "pv-refusal-action", label || "Try again");
	action.type = "button";
	box.append(action);
	return box;
}

/**
 * Draw one preview or browser pane. `state.refusal` wins over loading; an
 * address with no refusal and no loading is the ready frame.
 */
export function renderPreview(root, state = {}, doc = root?.ownerDocument) {
	if (!root) return null;
	doc ??= globalThis.document;
	ensurePreviewStyles(doc);
	root.classList?.add("pv-root");

	const frame = el(doc, "section", "pv-frame");
	const head = el(doc, "div", "pv-frame-head");
	head.append(el(doc, "span", "pv-title", String(state.title ?? "PREVIEW")));
	head.append(el(doc, "span", "pv-url", String(state.url ?? "")));
	frame.append(head);

	let content;
	if (state.refusal) content = refusal(doc, state.refusal, state.actionLabel);
	else if (state.loading) {
		content = el(doc, "div", "pv-loading", "Loading preview…");
		content.setAttribute?.("role", "status");
	} else if (!state.url) {
		content = el(doc, "div", "pv-empty");
		content.append(
			el(doc, "p", "pv-line", "No preview open."),
			el(doc, "p", "pv-hint", "Enter an address to show it here."),
		);
	} else {
		content = el(doc, "div", "pv-ready", "Preview surface");
	}
	frame.append(content);
	root.replaceChildren(frame);
	return root;
}

/** The strip that hosts the review, terminal and preview panes. */
export function renderTabs(root, tabs = [], doc = root?.ownerDocument) {
	if (!root) return null;
	doc ??= globalThis.document;
	ensurePreviewStyles(doc);
	const strip = el(doc, "div", "tab-strip pv-tabs");
	strip.setAttribute?.("role", "tablist");
	for (const tab of Array.isArray(tabs) ? tabs : []) {
		const node = el(doc, "button", "tab pv-tab");
		node.type = "button";
		node.setAttribute?.("role", "tab");
		node.setAttribute?.("aria-selected", String(Boolean(tab?.active)));
		node.append(el(doc, "span", "tab-label", String(tab?.label ?? "")));
		strip.append(node);
	}
	root.replaceChildren(strip);
	return root;
}

export function mount(root, ctx) {
	const draw = () => {
		const state = ctx?.state?.get?.() ?? ctx?.state ?? {};
		return renderPreview(root, state, root?.ownerDocument ?? globalThis.document);
	};
	const view = draw();
	ctx?.subscribe?.(draw);
	return view;
}
