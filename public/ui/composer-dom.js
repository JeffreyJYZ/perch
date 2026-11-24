// Composer markup has one home: public/index.html. mount() adopts those nodes by
// id; a bare test root gets the same shape so page tests need no browser.

const HINT = "Enter send · Shift+Enter newline · / commands";
const HINT_TITLE = "Drop images here · Esc clears the draft · Esc again cancels a running turn";
const ACCEPT = "image/png,image/jpeg,image/gif,image/webp";
export const PLACEHOLDER = "Send a message…";
export const DISABLED_PLACEHOLDER = "Start a session to write…";
export const DISABLED_HINT = "No session open — use New session to start one.";
export const NO_MODEL_PLACEHOLDER = "Choose a model to write…";
export const EMPTY_HINT = "Write something or attach an image before sending.";
export const WAIT_HINT = "Waiting for approval — answer the question above to continue.";
export const LOADING_HINT = "Attaching images — wait for them to finish.";

function byId(node, id) {
	if (!node) return null;
	if (node.id === id) return node;
	for (const kid of node.children ?? []) {
		const hit = byId(kid, id);
		if (hit) return hit;
	}
	return null;
}

function el(tag, id, cls, text) {
	const node = document.createElement(tag);
	if (id) node.id = id;
	node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

/**
 * The dead-control path: no session means no prompt. The field and its buttons
 * refuse, the placeholder says why, and the hint stays tabbable so the reason
 * is reachable and names the action that opens a session.
 */
export function setDisabled(parts, disabled, placeholder = DISABLED_PLACEHOLDER) {
	const { form, ta, pick, send, hint } = parts;
	if (!ta) return;
	ta.disabled = disabled;
	ta.placeholder = disabled ? placeholder : PLACEHOLDER;
	if (form?.classList) {
		if (disabled) form.classList.add("composer-off");
		else form.classList.remove("composer-off");
	}
	if (pick) pick.disabled = disabled;
	if (send?.classList) {
		if (disabled) send.classList.add("is-disabled");
		else send.classList.remove("is-disabled");
	}
	if (!hint) return;
	if (disabled) {
		hint.setAttribute("tabindex", "0");
		ta.setAttribute("aria-describedby", hint.id || "hint");
		setSendReason(send, hint, hint.textContent);
	} else {
		hint.removeAttribute?.("tabindex");
		ta.removeAttribute?.("aria-describedby");
		setSendReason(send, hint, null);
	}
}

/**
 * Every disabled Send carries the same announcement as the dead-composer path:
 * the button points at the focusable hint that says why it cannot send.
 */
export function setSendReason(send, hint, reason) {
	if (!send || !hint) return;
	if (reason) {
		hint.textContent = reason;
		hint.setAttribute("tabindex", "0");
		send.setAttribute("aria-describedby", hint.id || "hint");
	} else {
		hint.removeAttribute?.("tabindex");
		send.removeAttribute?.("aria-describedby");
	}
}

/** Spellcheck is off unless a saved setting turns it on. */
export function setSpellcheck(ta, on) {
	if (!ta || typeof ta.setAttribute !== "function") return;
	ta.setAttribute("spellcheck", on === true ? "true" : "false");
}

function build() {
	const form = el("div", "composer-form", "composer");
	const ta = el("textarea", "prompt", "composer-input");
	ta.rows = 2;
	ta.setAttribute("aria-label", "Prompt");
	setSpellcheck(ta, false);
	const chips = el("div", "chips", "attach-chips");
	const file = el("input", "attach-file", "attach-file");
	file.type = "file";
	file.accept = ACCEPT;
	file.multiple = true;
	file.hidden = true;
	const foot = el("div", null, "composer-foot");
	const pick = el("button", "attach", "composer-attach", "Attach");
	pick.type = "button";
	pick.title = "Attach an image";
	const hint = el("span", "hint", "composer-hint", HINT);
	hint.title = HINT_TITLE;
	const send = el("button", "send", "composer-send primary", "Send");
	send.type = "button";
	const stop = el("button", "stop", "composer-attach", "Stop");
	stop.type = "button";
	stop.hidden = true;
	const note = el("p", "composer-note", "sr-only control-note");
	note.setAttribute("aria-live", "polite");
	foot.append(pick, hint, send, stop);
	form.append(ta, chips, file, foot, note);
	return { form, ta, chips, file, pick, hint, send, stop, note, foot };
}

/** Adopt the shipped composer, or build an identical one for a bare root. */
export function buildComposer(root) {
	const form = byId(root, "composer-form");
	if (!form) return build();
	const get = (id) => byId(form, id);
	setSpellcheck(get("prompt"), false);
	const hint = get("hint");
	return {
		form,
		ta: get("prompt"),
		chips: get("chips"),
		file: get("attach-file"),
		pick: get("attach"),
		hint,
		send: get("send"),
		stop: get("stop"),
		note: get("composer-note"),
		foot: hint?.parentNode ?? null,
	};
}
