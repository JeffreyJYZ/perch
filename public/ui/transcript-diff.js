// Shared diff surface: the review row and /diff command notes draw the same
// path label plus a <pre> whose lines carry their own +/- tint. No bridge calls
// here; the review caller owns "invoke once when the row opens".
const WRITERS = new Set(["write", "edit", "patch"]);

/** Paths the last finished turn wrote, mirroring the backend's writtenPaths. */
export function changedPaths(items) {
	const list = Array.isArray(items) ? items : [];
	let from = -1;
	let to = -1;
	for (let i = 0; i < list.length; i++) {
		if (list[i]?.kind === "assistant") {
			from = to;
			to = i;
		}
	}
	if (from < 0) return [];
	const out = [];
	for (let i = from + 1; i <= to; i++) {
		const item = list[i];
		if (item?.kind !== "tool" || !WRITERS.has(item.name) || item.status !== "ok") continue;
		const path = typeof item.target === "string" ? item.target.trim() : "";
		if (path && !out.includes(path)) out.push(path);
	}
	return out;
}

/** Split a diff <pre> into per-line spans; the +/- prefix names the kind in text. */
export function tint(pre) {
	if (!pre || pre.dataset?.diffTinted) return pre;
	const doc = globalThis.document;
	const lines = String(pre.textContent ?? "").split("\n");
	const fresh = doc.createElement("pre");
	fresh.className = pre.className;
	if (fresh.dataset) fresh.dataset.diffTinted = "1";
	const kids = lines.map((line, i) => {
		const span = doc.createElement("span");
		const sign = line.slice(0, 1);
		const kind = sign === "+" ? " tr-diff-add" : sign === "-" ? " tr-diff-del" : "";
		span.className = "tr-diff-line" + kind;
		// Keep the newline inside the span so textContent stays byte-for-byte.
		span.textContent = line + (i < lines.length - 1 ? "\n" : "");
		return span;
	});
	fresh.replaceChildren(...kids);
	// Swap nodes rather than clearing textContent: a fresh <pre> is unambiguous
	// in both the browser and the small test DOM.
	const parent = pre.parent ?? pre.parentNode;
	if (parent) {
		parent.insertBefore(fresh, pre);
		pre.remove();
	}
	return fresh;
}

/** Upgrade /diff command notes in place, keeping their tr-command-* classes. */
export function tintCommandDiffs(node) {
	const found = [];
	const walk = (parent) => {
		for (const kid of parent?.children ?? []) {
			if (String(kid.className).includes("tr-command-diff")) found.push(kid);
			else walk(kid);
		}
	};
	walk(node);
	for (const pre of found) tint(pre);
}

/** A native disclosure: summary toggles with keyboard and screen readers. */
export function buildReviewRow(count, onOpen) {
	const doc = globalThis.document;
	const node = doc.createElement("details");
	node.className = "tr-review";
	const head = doc.createElement("summary");
	head.className = "tr-review-head";
	head.textContent = `Changed ${count} file${count === 1 ? "" : "s"}`;
	const body = doc.createElement("div");
	body.className = "tr-review-body";
	node.append(head, body);
	node.addEventListener("toggle", () => {
		if (node.open) onOpen();
	});
	return { node, head, body, drawn: null };
}

/**
 * Open the newest review disclosure in a root. The row's own `toggle` listener asks
 * `diff` once (and never again); this helper only changes `open` and scrolls. A
 * browser fires `toggle` from the assignment, the small test DOM needs it by hand.
 * No row means no action: an un-reviewed session answers nothing.
 */
export function openReviewRow(root) {
  let row = null;
  const walk = (node) => {
    if (row || !node) return;
    if (String(node.className).split(/\s+/).includes("tr-review")) {
      row = node;
      return;
    }
    for (const kid of node.children ?? []) walk(kid);
  };
  walk(root);
  if (!row) return false;
  if (!row.open) {
    row.open = true;
    row.fire?.("toggle");
  }
  row.scrollIntoView?.({ block: "nearest" });
  return true;
}

/** Draw one phase into the row; a refusal is the backend's sentence, verbatim. */
export function drawReview(rec, state) {
	if (!rec) return;
	const phase = state.status;
	const files = state.files ?? [];
	const sig = phase === "done"
		? "done:" + files.map((f) => String(f?.path) + "\u0000" + String(f?.diff)).join("\u0001")
		: phase === "error" ? "error:" + String(state.reason) : phase;
	if (rec.drawn === sig) return;
	rec.drawn = sig;
	const doc = globalThis.document;
	if (phase === "loading") {
		const line = doc.createElement("p");
		line.className = "tr-review-loading";
		line.textContent = "Loading diff…";
		rec.body.replaceChildren(line);
		return;
	}
	if (phase === "error") {
		const line = doc.createElement("p");
		line.className = "tr-review-refusal";
		line.textContent = String(state.reason ?? "");
		rec.body.replaceChildren(line);
		return;
	}
	if (phase !== "done") {
		rec.body.replaceChildren();
		return;
	}
	const kids = [];
	for (const file of files) {
		const path = doc.createElement("div");
		path.className = "tr-diff-path";
		path.textContent = String(file?.path ?? "");
		const block = doc.createElement("pre");
		block.className = "tr-diff";
		block.textContent = String(file?.diff ?? "");
		kids.push(path, tint(block));
	}
	rec.body.replaceChildren(...kids);
}
