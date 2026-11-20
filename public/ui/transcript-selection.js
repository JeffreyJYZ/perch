// Floating "Quote selection" action. The browser keeps its native selection;
// this only adds a button above a non-collapsed range inside a transcript body.
// Split from transcript.js for the 200-line cap. All document globals are read
// at call time so page-unit tests can supply their own small document.

import { quoteIntoComposer } from "./transcript-actions.js";

const GAP = 8;

function within(root, node) {
	for (let at = node; at; at = at.parent ?? at.parentNode) if (at === root) return true;
	return false;
}

function ownerBody(node) {
	for (let at = node; at; at = at.parent ?? at.parentNode) {
		if (at.classList?.contains?.("tr-body")) return at;
	}
	return null;
}

export function mountSelection(root, ctx, doc = globalThis.document) {
	let button = null;
	let text = "";

	function dismiss() {
		button?.remove?.();
		button = null;
		text = "";
	}

	function place(selection) {
		if (!button?.style) return;
		const rect = selection.getRangeAt?.(0)?.getBoundingClientRect?.();
		if (!rect) return;
		const above = rect.top - GAP;
		const below = Number.isFinite(rect.bottom) ? rect.bottom + GAP : GAP;
		const top = above >= 0 ? above : below;
		button.style.top = `${top}px`;
		button.style.left = `${rect.left}px`;
	}

	function show(selection) {
		if (!selection || selection.isCollapsed || selection.collapsed) return dismiss();
		const body = ownerBody(selection.anchorNode ?? selection.focusNode);
		if (!body || !within(root, body)) return dismiss();
		const value = String(selection.toString?.() ?? "").trim();
		if (!value) return dismiss();
		text = value;
		if (!button) {
			button = doc.createElement("button");
			button.type = "button";
			button.className = "tr-quote-selection";
			button.textContent = "Quote selection";
			// Keep the native selection alive until the click reads it; otherwise a
			// selectionchange on mousedown dismisses the button before it is clicked.
			button.addEventListener?.("mousedown", (event) => event.preventDefault?.());
			button.addEventListener?.("click", () => {
				if (quoteIntoComposer(text)) dismiss();
			});
			root.appendChild(button);
		}
		place(selection);
	}

	doc?.addEventListener?.("keydown", (event) => {
		if (event.key === "Escape") dismiss();
	});
	doc?.addEventListener?.("pointerdown", (event) => {
		if (button && event.target !== button) dismiss();
	});

	return { show, dismiss, button: () => button };
}
