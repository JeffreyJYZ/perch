// Transcript lane: draws ctx.state.items, nothing else. New items are appended;
// a streaming delta mutates one item's text, so only that item's body is redrawn.
// Item builders live in transcript-items.js; copy/quote in transcript-actions.js.
import { buildItem, updateItem } from "./transcript-items.js";
import { decorate } from "./transcript-actions.js";
import { changedPaths, buildReviewRow, drawReview } from "./transcript-diff.js";
import { move } from "./transcript-nav.js";
import { mountSelection } from "./transcript-selection.js";
import { followOnShow } from "./transcript-pin.js";
import { syncActivity } from "./transcript-activity.js";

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
	let lastSession = null;
	const selection = mountSelection(root, ctx);
	globalThis.document?.addEventListener?.("selectionchange", () => selection.show(globalThis.document?.getSelection?.()));
	// Message keys scroll only. No focus() call, so the composer keeps the caret.
	function stepMessage(direction) { if (move(root, direction)) following = false; }
	function streaming() { return readState(ctx).turn === "running"; }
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
		// A hairline fade only when there is content above the fold, so the first line of a
		// fresh transcript is never dimmed.
		if (typeof root.scrollTop === "number") root.classList.toggle("is-scrolled", root.scrollTop > 2);
		if (following) toTail();
	}
	root.addEventListener("scroll", sync);
	button.addEventListener("click", () => {
		following = true;
		toTail();
		sync();
		root.focus?.(); // the button hides; move focus back to the scroll region
	});
	// A hidden pane resizing back into view is not a render; re-pin the tail.
	followOnShow(root, () => following, () => { toTail(); sync(); });
	let recs = []; // records parallel to the rendered items, keyed by identity

	// Review: one row per finished turn that wrote files. The row asks `diff`
	// only when opened, once; a refusal becomes its own line and ends asking.
	const ids = new WeakMap();
	let seq = 0;
	let reviewKey = null;
	let reviewRec = null;
	let review = { status: "idle", files: [], reason: "" };
	function identity(obj) {
		if (!obj || typeof obj !== "object") return "";
		if (!ids.has(obj)) ids.set(obj, ++seq);
		return String(ids.get(obj));
	}
	function openReview() {
		// Collapse/re-expand, or any number of renders, never re-invoke.
		if (review.status !== "idle") return;
		review = { status: "loading", files: [], reason: "" };
		if (reviewRec) drawReview(reviewRec, review);
		const id = readState(ctx).activeId;
		let answer;
		try {
			answer = ctx.invoke?.("diff", { id });
		} catch (error) {
			answer = { ok: false, reason: error?.message ? String(error.message) : String(error) };
		}
		void Promise.resolve(answer).then((result) => {
			if (review.status !== "loading") return; // a new turn started meanwhile
			if (result?.ok === false) {
				review = { status: "error", files: [], reason: String(result.reason ?? "") };
			} else if (Array.isArray(result?.files)) {
				review = { status: "done", files: result.files, reason: "" };
			} else {
				review = { status: "error", files: [], reason: "diff answered no files" };
			}
			if (reviewRec) drawReview(reviewRec, review);
		}, (error) => {
			if (review.status !== "loading") return;
			const reason = error?.message ? String(error.message) : String(error);
			review = { status: "error", files: [], reason };
			if (reviewRec) drawReview(reviewRec, review);
		});
	}
	function syncReview(state, items) {
		const paths = state.turn === "idle" ? changedPaths(items) : [];
		const last = items.length ? items[items.length - 1] : null;
		const key = paths.length
			? `${state.activeId ?? ""}|${identity(last)}|${paths.join("\u0000")}`
			: null;
		if (key !== reviewKey) {
			reviewKey = key;
			review = { status: "idle", files: [], reason: "" };
			reviewRec?.node.remove();
			reviewRec = null;
		}
		if (!key) return;
		if (!reviewRec) {
			reviewRec = buildReviewRow(paths.length, openReview);
			root.insertBefore(reviewRec.node, anchor);
		}
		drawReview(reviewRec, review);
	}

	function render() {
		const state = readState(ctx);
		// A session switch is not a scroll: open the new conversation at its tail, even if the
		// previous one was left scrolled up. Without this the transcript can open mid-history.
		const session = state.activeId ?? null;
		if (session !== lastSession) {
			lastSession = session;
			following = true;
		}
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

		// Copy/quote and code-block buttons; re-run each render because a delta
		// replaces a streaming body's children, and every helper is idempotent.
		for (const rec of recs) decorate(rec, ctx);

		syncReview(state, items);

		// Only the open streaming item announces; settled items stay quiet.
		for (const rec of recs) {
			if (!rec.body) continue;
			const open = rec.item === state.openItem && (rec.kind === "assistant" || rec.kind === "reasoning");
			if (open) rec.body.setAttribute("aria-live", "polite");
			else rec.body.removeAttribute("aria-live");
		}
		syncActivity(root, anchor, state, items);
		sync();
	}

	render();
	if (ctx.subscribe) ctx.subscribe(render);
	const view = { render, following: () => following, selection };
	view.previousMessage = () => stepMessage(-1);
	view.nextMessage = () => stepMessage(1);
	return view;
}
