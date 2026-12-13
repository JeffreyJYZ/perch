// Composer markup has one home: public/index.html. mount() adopts those nodes by
// id; a bare test root gets the same shape so page tests need no browser.

const ACCEPT = "image/png,image/jpeg,image/gif,image/webp";
export const PLACEHOLDER = "Send a message…";
export const DISABLED_PLACEHOLDER = "Start a session to write…";
export const DISABLED_HINT = "Choose a project above before sending.";
export const NO_MODEL_PLACEHOLDER = "Choose a model to write…";
export const EMPTY_HINT = "Write something or attach an image before sending.";
export const WAIT_HINT = "Waiting for approval: answer the question above to continue.";
export const LOADING_HINT = "Attaching images: wait for them to finish.";
export const REASON_ID = "composer-reason";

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
 * The dead-control path: no session or no model replaces the placeholder with the
 * reason and points both the field and Send at one sr-only explanation. No hint
 * node lives in the bar any more; the placeholder is the visible announcement.
 */
export function setDisabled(parts, disabled, reason = DISABLED_PLACEHOLDER) {
	const { form, ta, pick, send, reason: reasonNode } = parts;
	if (!ta) return;
	ta.disabled = disabled;
	// The caller passes the blocking reason (or the normal placeholder) verbatim.
	ta.placeholder = reason;
	if (form?.classList) {
		if (disabled) form.classList.add("composer-off");
		else form.classList.remove("composer-off");
	}
	if (pick) pick.disabled = disabled;
	if (send?.classList) {
		if (disabled) send.classList.add("is-disabled");
		else send.classList.remove("is-disabled");
	}
	setSendReason(send, reasonNode, disabled ? reason : null);
	if (!ta.removeAttribute) return;
	if (disabled) ta.setAttribute("aria-describedby", REASON_ID);
	else ta.removeAttribute("aria-describedby");
}

/** One sr-only explanation serves both the disabled field and the disabled Send. */
export function setSendReason(send, reasonNode, reason) {
	if (!send) return;
	if (reasonNode && reason) reasonNode.textContent = reason;
	if (reason) send.setAttribute("aria-describedby", REASON_ID);
	else {
		if (reasonNode) reasonNode.textContent = "";
		if (send.removeAttribute) send.removeAttribute("aria-describedby");
	}
}

/** Spellcheck is off unless a saved setting turns it on. */
export function setSpellcheck(ta, on) {
	if (!ta || typeof ta.setAttribute !== "function") return;
	ta.setAttribute("spellcheck", on === true ? "true" : "false");
}

function build() {
	const form = el("div", "composer-form", "composer");
	const inputWrap = el("div", null, "composer-input-wrap");
	const prefix = el("span", "composer-mode-prefix", "composer-mode-prefix");
	prefix.setAttribute("aria-hidden", "true");
	prefix.hidden = true;
	const ta = el("textarea", "prompt", "composer-input");
	ta.rows = 2;
	ta.setAttribute("aria-label", "Prompt");
	setSpellcheck(ta, false);
	inputWrap.append(prefix, ta);
	const chips = el("div", "chips", "attach-chips");
	const file = el("input", "attach-file", "attach-file");
	file.type = "file";
	file.accept = ACCEPT;
	file.multiple = true;
	file.hidden = true;
	const pick = el("button", "attach", "composer-attach", "Attach");
	pick.type = "button";
	pick.title = "Attach image";
	pick.hidden = true;
	const foot = el("div", null, "composer-foot");
	const model = el("button", "composer-model", "composer-model is-empty");
	model.type = "button";
	model.setAttribute("aria-label", "Current model");
	model.setAttribute("aria-haspopup", "dialog");
	const label = el("span", "composer-model-label", "composer-model-label", "No model selected");
	const caret = el("span", null, "composer-caret", "▾");
	caret.setAttribute("aria-hidden", "true");
	model.append(label, caret);
	const actions = el("div", "composer-actions", "composer-actions");
	const dockToggle = el("button", "dock-toggle", "composer-dock-toggle", "Dock");
	dockToggle.type = "button";
	dockToggle.setAttribute("aria-label", "Toggle bottom panel");
	const overflow = el("button", "composer-menu-open", "composer-overflow");
	overflow.type = "button";
	overflow.setAttribute("aria-label", "More composer actions");
	overflow.setAttribute("aria-haspopup", "menu");
	overflow.setAttribute("aria-expanded", "false");
	const send = el("button", "send", "composer-send primary", "Send");
	send.type = "button";
	const stop = el("button", "stop", "composer-attach composer-stop", "Stop");
	stop.type = "button";
	stop.hidden = true;
	actions.append(dockToggle, overflow, send, stop);
	foot.append(model, actions);
	const menu = el("div", "composer-menu", "composer-menu");
	menu.setAttribute("role", "menu");
	menu.setAttribute("aria-label", "Composer actions");
	menu.hidden = true;
	const reason = el("span", REASON_ID, "sr-only composer-reason");
	reason.setAttribute("aria-live", "polite");
	const tip = el("p", "composer-tip", "composer-tip");
	tip.hidden = true;
	const note = el("p", "composer-note", "sr-only control-note");
	note.setAttribute("aria-live", "polite");
	form.append(inputWrap, chips, file, pick, foot, menu, reason, tip, note);
	return {
		form, ta, chips, file, pick, send, stop, note, foot, model, label, caret,
		overflow, actions, menu, reason, tip, prefix, inputWrap, dockToggle,
	};
}

/** Adopt the shipped composer, or build an identical one for a bare root. */
export function buildComposer(root) {
	const form = byId(root, "composer-form");
	if (!form) return build();
	const get = (id) => byId(form, id);
	const ta = get("prompt");
	setSpellcheck(ta, false);
	const prefix = get("composer-mode-prefix");
	return {
		form,
		ta,
		chips: get("chips"),
		file: get("attach-file"),
		pick: get("attach"),
		model: get("composer-model"),
		label: get("composer-model-label"),
		overflow: get("composer-menu-open"),
		dockToggle: get("dock-toggle"),
		actions: get("composer-actions"),
		menu: get("composer-menu"),
		reason: get(REASON_ID),
		tip: get("composer-tip"),
		prefix,
		inputWrap: prefix?.parentNode ?? null,
		send: get("send"),
		stop: get("stop"),
		note: get("composer-note"),
		foot: get("composer-model")?.parentNode ?? null,
	};
}
