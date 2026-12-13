// Transcript lane: draws ctx.state.items, nothing else. New items are appended;
// a streaming delta mutates one item's text, so only that item's body is redrawn.
// Item builders live in transcript-items.js; copy/quote in transcript-actions.js.
import { buildItem, updateItem } from "./transcript-items.js";
import { decorate } from "./transcript-actions.js";
import { changedPaths, buildReviewRow, drawReview } from "./transcript-diff.js";
import { mountSelection } from "./transcript-selection.js";
import { syncActivity } from "./transcript-activity.js";
import { createScroller } from "./transcript-scroll.js";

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
	empty.textContent = "Replies appear here once you send a message.";
	root.appendChild(empty);

	const scroller = createScroller(root, () => readState(ctx));
	const anchor = scroller.anchor;
	let lastSession = null;
	const selection = mountSelection(root, ctx);
	globalThis.document?.addEventListener?.("selectionchange", () => selection.show(globalThis.document?.getSelection?.()));
	let recs = []; // records parallel to the rendered items, keyed by identity
	let placeToolbar = () => {};
	// Arrows paint only with a session open holding messages; chords unaffected.
	let navVisible = false;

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
		// A session switch opens at its first row. Tail-pinning is earned by an
		// explicit jump to the end, not assumed from a past session's scroll.
		const session = state.activeId ?? null;
		if (session !== lastSession) {
			lastSession = session;
			scroller.markOpenAtTop();
		}
		const items = Array.isArray(state.items) ? state.items : [];
		navVisible = Boolean(state.activeId) && items.length > 0;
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
		scroller.settleOpen();
		placeToolbar();
	}

	render();
	if (ctx.subscribe) ctx.subscribe(render);
	const view = { render, following: () => scroller.following(), selection };
	view.previousMessage = () => scroller.stepMessage(-1);
	view.nextMessage = () => scroller.stepMessage(1);

	const toolbar = document.createElement("div");
	toolbar.className = "transcript-toolbar";
	const prev = document.createElement("button");
	prev.type = "button";
	prev.id = "transcript-prev";
	prev.className = "transcript-nav";
	prev.textContent = "↑";
	prev.setAttribute("aria-label", "Previous message");
	prev.addEventListener("click", () => view.previousMessage());
	const next = document.createElement("button");
	next.type = "button";
	next.id = "transcript-next";
	next.className = "transcript-nav";
	next.textContent = "↓";
	next.setAttribute("aria-label", "Next message");
	next.addEventListener("click", () => view.nextMessage());
	toolbar.append(prev, next);
	// The arrows belong in the tab-strip header row (session title left, overflow
	// menu right), not on a row of their own above the first message. The strip
	// re-renders its children on state changes, so placement runs on every
	// transcript render and again when the strip replaces its children.
	let toolbarHost = null;
	const findHost = () => { try { return globalThis.document?.querySelector?.("#tab-strip") ?? null; } catch { return null; } };
	toolbarHost = findHost();
	let observing = false;
	const observeHost = () => {
		if (observing || !toolbarHost) return;
		try { new globalThis.MutationObserver(placeToolbar).observe(toolbarHost, { childList: true }); observing = true; } catch { /* no observer in the small test DOM */ }
	};
	placeToolbar = () => {
		// Inside the tab strip or nowhere: content space never hosts the arrows.
		toolbar.hidden = !navVisible;
		toolbarHost ??= findHost();
		if (!navVisible || !toolbarHost) { toolbar.remove?.(); return; }
		observeHost();
		const held = toolbarHost.children ? [...toolbarHost.children].includes(toolbar) : toolbarHost.contains?.(toolbar);
		if (!held) toolbarHost.append(toolbar);
	};
	placeToolbar();
	observeHost();

	return view;
}
