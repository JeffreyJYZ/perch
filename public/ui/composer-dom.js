// Composer markup has one home: public/index.html. mount() adopts those nodes by
// id; a bare test root gets the same shape so page tests need no browser.

const HINT = "Enter send · Shift+Enter newline · / commands";
const HINT_TITLE = "Drop images here · Esc clears the draft · Esc again cancels a running turn";
const ACCEPT = "image/png,image/jpeg,image/gif,image/webp";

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
	return { form, ta, chips, file, pick, hint, send, stop, note };
}

/** Adopt the shipped composer, or build an identical one for a bare root. */
export function buildComposer(root) {
	const form = byId(root, "composer-form");
	if (!form) return build();
	const get = (id) => byId(form, id);
	setSpellcheck(get("prompt"), false);
	return {
		form,
		ta: get("prompt"),
		chips: get("chips"),
		file: get("attach-file"),
		pick: get("attach"),
		hint: get("hint"),
		send: get("send"),
		stop: get("stop"),
		note: get("composer-note"),
	};
}
