// Optional comment step for Quote. The quote itself is inserted by
// transcript-actions.js as before; this popover only appends a comment.
// DOM globals are read at call time so page tests can stub a small document.

let panel = null;
let field = null;
let cancelButton = null;
let wired = false;
let done = false;
let styles = false;

function linkStyles() {
	if (styles || !globalThis.document?.head) return;
	styles = true;
	const style = globalThis.document.createElement("style");
	style.textContent = `
.tr-quote-comment { width: min(24rem, calc(100vw - 2rem)); padding: .6rem .75rem;
  border: 1px solid var(--line); border-radius: 8px; background: var(--bg-layer);
  color: var(--text-base); font: inherit; }
.tr-quote-comment label { display: block; margin-block-end: .25rem; }
.tr-quote-comment textarea { width: 100%; min-height: 3rem; font: inherit; }
.tr-quote-comment button { margin-inline-start: .4rem; }
@supports (position-area: block-start) {
  .tr-quote-comment { inset: auto; margin: 0; position-area: block-start span-inline-end;
    position-try-fallbacks: flip-block, flip-block flip-inline; }
}
`;
	globalThis.document.head.appendChild(style);
}

function el(tag, props) {
	const node = globalThis.document.createElement(tag);
	for (const [key, value] of Object.entries(props)) {
		if (key === "text") node.textContent = value;
		else if (key === "type") node.type = value;
		else if (key === "class") node.className = value;
		else node.setAttribute(key, value);
	}
	return node;
}

function build() {
	const body = globalThis.document?.body;
	if (panel && (panel.parentNode ?? panel.parent) !== body) { panel = null; wired = false; }
	if (panel) return;
	linkStyles();
	field = el("textarea", { id: "quote-comment", name: "comment", "aria-label": "Comment (optional)" });
	const label = el("label", { for: field.id, text: "Comment (optional)" });
	const submit = el("button", { type: "submit", text: "Add comment" });
	cancelButton = el("button", { type: "button", class: "tr-quote-cancel", text: "Cancel" });
	panel = el("form", { class: "tr-quote-comment", popover: "auto", "aria-label": "Quote comment" });
	panel.append(label, field, submit, cancelButton);
	body?.appendChild?.(panel);
}

function finish(comment) {
	if (done) return;
	done = true;
	if (typeof panel.hidePopover === "function") panel.hidePopover();
	else panel.hidden = true;
	const ta = globalThis.document?.getElementById?.("prompt");
	const text = String(comment ?? "").trim();
	if (ta && text) {
		ta.value = (ta.value ?? "") + "\n\n" + text;
		if (typeof ta.fire === "function") ta.fire("input"); // test DOM
		else if (globalThis.Event && typeof ta.dispatchEvent === "function") {
			ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
		}
	}
	if (ta) {
		const at = ta.value?.length ?? 0;
		ta.setSelectionRange?.(at, at);
		ta.focus?.();
	}
}

function wire() {
	if (wired) return;
	wired = true;
	panel.addEventListener("submit", (event) => { event.preventDefault(); finish(field.value); });
	cancelButton.addEventListener("click", () => finish(""));
	panel.addEventListener("keydown", (event) => {
		if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(""); }
	});
	field.addEventListener("keydown", (event) => {
		if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(""); return; }
		if (event.key !== "Enter" || event.shiftKey) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.isComposing || event.keyCode === 229) return; // IME confirmation is not a submit
		if (typeof panel.requestSubmit === "function") panel.requestSubmit();
		else finish(field.value);
	});
}

/** Open the optional comment popover after the quote was inserted as today. */
export function openQuoteComment(button) {
	build();
	done = false;
	field.value = "";
	wire();
	if (typeof panel.showPopover === "function") panel.showPopover({ source: button });
	else panel.hidden = false; // page-unit DOM has no popover implementation
	if (!globalThis.CSS?.supports?.("position-area: block-start")) {
		const rect = button.getBoundingClientRect?.();
		if (rect && Number.isFinite(rect.top)) {
			panel.style.top = `${Math.max(8, rect.top - 8)}px`;
			panel.style.left = `${Math.max(8, rect.left)}px`;
			panel.style.transform = "translateY(-100%)";
		}
	} else {
		panel.style.top = panel.style.left = panel.style.transform = "";
	}
	field.focus?.();
}
