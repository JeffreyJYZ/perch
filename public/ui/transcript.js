// Transcript lane: draws ctx.state.items, nothing else. New items are appended;
// a streaming delta mutates one item's text, so only that item's body is redrawn.
// Item builders live in transcript-items.js beside this file (200-line cap).
import { buildItem, updateItem } from "./transcript-items.js";

const JUMP_LABEL = "Jump to latest";
const TAIL_EPSILON = 2; // px; inside this the view counts as following the tail

function readState(ctx) {
	const s = ctx.state;
	if (!s) return {};
	// Tolerate a store wrapper exposing get(); otherwise it is a plain state object.
	if (typeof s.get === "function") {
		try {
			const all = s.get();
			if (all && typeof all === "object") return all;
		} catch { /* fall through to plain object */ }
	}
	return s;
}

export function mount(root, ctx) {
	root.classList.add("transcript");
	root.setAttribute("role", "log");
	root.setAttribute("aria-label", "Transcript");
	const empty = document.createElement("p");
	empty.className = "tr-empty";
	empty.textContent = "No messages yet. Send a prompt to start this session.";
	root.appendChild(empty);

	// The control sits in a zero-height sticky anchor at the end of the scroll
	// content. It stays out of normal flow, so showing it moves no transcript item.
	const anchor = document.createElement("div");
	anchor.className = "tr-follow-anchor";
	const button = document.createElement("button");
	button.type = "button";
	button.className = "tr-follow";
	button.setAttribute("aria-label", JUMP_LABEL);
	button.textContent = JUMP_LABEL;
	button.hidden = true;
	anchor.appendChild(button);
	root.appendChild(anchor);

	let following = true;
	function streaming() {
		return readState(ctx).turn === "running";
	}
	// All three numbers come from the scroll container itself; no window listener.
	function tailGap() {
		const height = typeof root.scrollHeight === "number" ? root.scrollHeight : 0;
		const view = typeof root.clientHeight === "number" ? root.clientHeight : 0;
		const top = typeof root.scrollTop === "number" ? root.scrollTop : 0;
		return Math.max(0, height - view - top);
	}
	function toTail() {
		if (typeof root.scrollHeight === "number") root.scrollTop = root.scrollHeight;
	}
	function sync() {
		const viewport = typeof root.clientHeight === "number" ? root.clientHeight : 0;
		const gap = tailGap();
		if (gap <= TAIL_EPSILON) following = true;
		else if (gap > viewport) following = false;
		button.hidden = !streaming() || following || gap <= viewport;
		if (following) toTail();
	}
	root.addEventListener("scroll", sync);
	button.addEventListener("click", () => {
		following = true;
		toTail();
		sync();
		root.focus?.(); // the button hides; move focus back to the scroll region
	});

	let recs = []; // records parallel to the rendered items, keyed by identity
	function render() {
		const state = readState(ctx);
		const items = Array.isArray(state.items) ? state.items : [];
		empty.hidden = items.length > 0;
		const next = [];
		for (let i = 0; i < items.length; i++) {
			const item = items[i];
			let rec = recs[i];
			if (!rec || rec.item !== item) {
				rec = buildItem(item);
				root.insertBefore(rec.node, anchor);
			} else {
				updateItem(rec, item);
			}
			next.push(rec);
		}
		const keep = new Set(next.map((r) => r.node));
		for (const rec of recs) if (!keep.has(rec.node)) rec.node.remove();
		recs = next;

		// Only the open streaming item announces; settled items stay quiet.
		for (const rec of recs) {
			if (!rec.body) continue;
			const open = rec.item === state.openItem && (rec.kind === "assistant" || rec.kind === "reasoning");
			if (open) rec.body.setAttribute("aria-live", "polite");
			else rec.body.removeAttribute("aria-live");
		}
		sync();
	}

	render();
	if (ctx.subscribe) ctx.subscribe(render);
	return { render, following: () => following };
}
