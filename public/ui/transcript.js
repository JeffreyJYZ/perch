// Transcript lane: draws ctx.state.items, nothing else. New items are appended;
// a streaming delta mutates one item's text, so only that item's body is redrawn.
// Item builders live in transcript-items.js beside this file (200-line cap).
import { buildItem, updateItem } from "./transcript-items.js";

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
				root.appendChild(rec.node);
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
	}

	render();
	if (ctx.subscribe) ctx.subscribe(render);
	return { render };
}
