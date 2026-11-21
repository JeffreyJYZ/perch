// Live activity row for a running turn. One node at the tail of the transcript: THINKING while
// nothing has appeared, then an expanded REASONING disclosure while reasoning streams. A tool card
// or assistant draft removes the row entirely — that item is the activity. transcript.js only
// needs one additive call per render; this module owns the node and its phase.
import { MOTION_ATTRIBUTE, REDUCE_VALUE } from "./motion.js";

const CLASS = "tr-activity";
const ROOTS = new WeakMap(); // root -> row node
const META = new WeakMap(); // row node -> phase/user state

function reduced() {
	const os = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
	if (os?.matches === true) return true;
	const html = globalThis.document?.documentElement;
	return typeof html?.getAttribute === "function" && html.getAttribute(MOTION_ATTRIBUTE) === REDUCE_VALUE;
}

function reasoningOf(state, items) {
	for (const draft of state.drafts || []) {
		if (draft?.kind === "reasoning") return { item: draft, streaming: true };
	}
	for (let i = items.length - 1; i >= 0; i--) {
		if (items[i]?.kind === "reasoning") return { item: items[i], streaming: false };
	}
	return null;
}

/** The phase the row should show, or null when an item has taken over the activity. */
export function activityPhase(state, items) {
	if (state?.turn !== "running") return null;
	for (const item of items) {
		if (item?.kind === "assistant" || item?.kind === "tool") return null;
	}
	return reasoningOf(state, items) ? "reasoning" : "thinking";
}

function el(cls, tag = "div") {
	const node = document.createElement(tag);
	node.className = cls;
	return node;
}

function label(text, tag = "span", cls = "tr-activity-label") {
	const node = el(cls, tag);
	node.textContent = text;
	return node;
}

function isOpen(details) {
	const value = details.getAttribute("open");
	return value !== undefined && value !== null;
}

function setOpen(details, open) {
	if (open) details.setAttribute("open", "");
	else details.removeAttribute("open");
}

function indexOf(parent, node) {
	const kids = parent.children || [];
	return typeof kids.indexOf === "function" ? kids.indexOf(node) : Array.prototype.indexOf.call(kids, node);
}

function walk(node, cls, out = []) {
	if ((node.className || "").split(/\s+/).includes(cls)) out.push(node);
	for (const kid of node.children || []) walk(kid, cls, out);
	return out;
}

function place(node, root, anchor) {
	const parent = node.parentNode ?? node.parent;
	if (parent === root && indexOf(root, node) === indexOf(root, anchor) - 1) return;
	if (parent && typeof node.remove === "function") node.remove();
	root.insertBefore(node, anchor);
}

function thinking(node, meta) {
	const children = [label("THINKING")];
	if (!reduced()) {
		const dots = el("tr-activity-dots is-animated", "span");
		dots.setAttribute("aria-hidden", "true");
		for (let i = 0; i < 3; i++) dots.appendChild(el("tr-activity-dot", "span"));
		children.push(dots);
	}
	node.replaceChildren(...children);
	meta.userOpen = null;
}

function reasoning(node, meta) {
	const details = el("tr-activity-reasoning", "details");
	const sum = label("REASONING", "summary", "tr-label");
	const body = el("tr-body tr-markdown");
	// A deliberate click wins over the streaming default. preventDefault stops the native
	// summary toggle so one code path owns `open` in both the browser and the unit DOM.
	sum.addEventListener("click", (event) => {
		event.preventDefault?.();
		meta.userOpen = !isOpen(details);
		setOpen(details, meta.userOpen);
	});
	details.append(sum, body);
	node.replaceChildren(details);
	meta.details = details;
	meta.body = body;
	meta.text = "";
}

/** Insert, update or remove the single row. Returns the row or null when no phase is active. */
export function syncActivity(root, anchor, state, items, phase = activityPhase(state, items)) {
	let node = ROOTS.get(root);
	if (!phase) {
		if (node?.parent) node.remove();
		for (const item of walk(root, "tr-reasoning")) item.hidden = false;
		return null;
	}
	if (!node) {
		node = el(CLASS);
		node.setAttribute("role", "status");
		ROOTS.set(root, node);
		META.set(node, { phase: "", userOpen: null, details: null, body: null, text: "" });
	}
	const meta = META.get(node);
	if (meta.phase !== phase) {
		meta.phase = phase;
		if (phase === "thinking") thinking(node, meta);
		else reasoning(node, meta);
	}
	node.setAttribute("data-phase", phase);
	if (phase === "reasoning") {
		const info = reasoningOf(state, items);
		// Streaming opens by default; a settled item collapses unless the person opened it.
		setOpen(meta.details, info.streaming ? meta.userOpen !== false : meta.userOpen === true);
		const text = String(info.item?.text ?? "");
		if (meta.text !== text) {
			meta.body.textContent = text;
			meta.text = text;
		}
	}
	// The row is the visible disclosure while it exists; the settled item stays behind it.
	for (const item of walk(root, "tr-reasoning")) item.hidden = phase === "reasoning";
	place(node, root, anchor);
	return node;
}
