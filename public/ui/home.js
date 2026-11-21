// Home lane: the quiet landing when sessions exist and none is active. Onboarding
// owns the empty case; the transcript owns the open one. Rows reuse the rail's
// session.select path; the filter reuses sidebar-search.js's visible()/noMatch()
// rule — one rule, not a second copy — as a pure draw, no backend call.

import { noMatch, visible } from "./sidebar-search.js";

const LABEL = "Recent sessions";
const MAX_ROWS = 8;
const NEW = "session.new";
const OPEN = "session.select";

export function basename(path) {
	const clean = String(path ?? "").replace(/[\\/]+$/, "");
	return clean ? (clean.split(/[\\/]/).pop() ?? "") : "";
}
export function relativeTime(when, now = Date.now()) {
	const time = Number(when);
	if (!Number.isFinite(time) || time <= 0) return "";
	const secs = Math.max(0, Math.floor((now - time) / 1000));
	if (secs < 60) return "just now";
	const mins = Math.floor(secs / 60);
	if (mins < 60) return `${mins}m ago`;
	const hours = Math.floor(mins / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days === 1) return "yesterday";
	if (days < 7) return `${days}d ago`;
	const weeks = Math.floor(days / 7);
	return weeks < 5 ? `${weeks}w ago` : `${Math.floor(days / 30)}mo ago`;
}
function within(root, node) {
	if (!node) return false;
	if (typeof root.contains === "function") return root.contains(node);
	for (let n = node; n; n = n.parentNode || n.parent) if (n === root) return true;
	return false;
}
function focusedId(root) {
	const active = globalThis.document?.activeElement;
	if (!within(root, active)) return null;
	return active?.getAttribute?.("data-session-id") ?? null;
}
function findSessionButton(root, id) {
	const walk = (node) => {
		for (const kid of node.children || []) {
			if (kid.tagName === "button" && kid.getAttribute?.("data-session-id") === id) return kid;
			const hit = walk(kid);
			if (hit) return hit;
		}
		return null;
	};
	return walk(root);
}
function sessionRow(ctx, session) {
	const li = document.createElement("li");
	li.className = "home-row";
	const button = document.createElement("button");
	button.type = "button";
	button.className = "home-session";
	const id = session.id;
	button.setAttribute("data-session-id", id);
	const title = session.title || "Untitled session";
	const folder = basename(session.worktree);
	const when = relativeTime(session.updatedAt ?? session.createdAt);
	button.setAttribute("aria-label", [title, folder, when].filter(Boolean).join(", "));
	const name = document.createElement("span");
	name.className = "home-title";
	name.textContent = title;
	const where = document.createElement("span");
	where.className = "home-where";
	where.textContent = folder;
	const time = document.createElement("span");
	time.className = "home-when";
	time.textContent = when;
	button.append(name, where, time);
	button.addEventListener("click", () => ctx.command?.(OPEN, { id }));
	li.append(button);
	return li;
}
function ghost(label) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "home-ghost";
	button.textContent = label;
	return button;
}

// Typing redraws live; Escape clears and keeps focus. Matching is the rail's rule.
function searchField(onInput) {
	const input = document.createElement("input");
	input.type = "search";
	input.className = "home-search";
	input.placeholder = "Search recent sessions";
	input.setAttribute("aria-label", "Search recent sessions");
	input.setAttribute("autocomplete", "off");
	input.setAttribute("autocorrect", "off");
	input.setAttribute("autocapitalize", "none");
	input.setAttribute("spellcheck", "false");
	input.addEventListener("input", onInput);
	input.addEventListener("keydown", (ev) => {
		if (ev.key !== "Escape") return;
		ev.preventDefault();
		input.value = "";
		onInput();
		input.focus();
	});
	return input;
}
function panel(ctx, onInput) {
	const nav = document.createElement("nav");
	nav.className = "home";
	nav.setAttribute("aria-label", LABEL);
	const label = document.createElement("p");
	label.className = "home-label";
	label.textContent = LABEL;
	const field = searchField(onInput);
	const list = document.createElement("ul");
	list.className = "home-list";
	const actions = document.createElement("div");
	actions.className = "home-actions";
	const start = ghost("New session");
	const folder = ghost("Open folder…");
	start.addEventListener("click", () => ctx.command?.(NEW));
	folder.addEventListener("click", () => ctx.command?.(NEW));
	actions.append(start, folder);
	nav.append(label, field, list, actions);
	return { nav, field, list };
}

export function mount(root, ctx) {
	if (!root?.replaceChildren) return { render() {} };
	let showing = false;
	let field = null;
	let listEl = null;
	let sessions = [];

	// Pure DOM redraw over the in-memory list: no invoke, no command. Clearing the
	// query simply draws the full list again through the rail's visible() rule.
	function drawList() {
		if (!listEl || !field) return;
		const { typed, query, rows } = visible(field, sessions);
		listEl.replaceChildren();
		if (!rows.length) {
			if (query) {
				const line = noMatch(typed);
				line.classList.add("home-empty");
				listEl.append(line);
			}
			return;
		}
		for (const s of rows.slice(0, MAX_ROWS)) listEl.append(sessionRow(ctx, s));
	}
	function render() {
		const next = ctx.state?.get?.("sessions") ?? [];
		const activeId = ctx.state?.get?.("activeId") ?? null;
		if (!next.length || activeId != null) {
			root.replaceChildren();
			root.hidden = true;
			showing = false;
			field = null;
			listEl = null;
			sessions = next;
			return;
		}
		// Restore a focused row after a redraw, unless the field held focus: then
		// keep the query and refocus the field instead.
		const restoreId = focusedId(root);
		const keepQuery = field?.value ?? "";
		const fieldHadFocus = Boolean(field) && globalThis.document?.activeElement === field;
		sessions = next;
		const built = panel(ctx, drawList);
		field = built.field;
		listEl = built.list;
		field.value = keepQuery;
		root.replaceChildren(built.nav);
		root.hidden = false;
		showing = true;
		drawList();
		if (fieldHadFocus) field.focus?.();
		else if (restoreId) findSessionButton(root, restoreId)?.focus?.();
	}
	// `/` focuses the field only while home shows, so it cannot steal the
	// composer's slash. Never take a key already inside a text field.
	function keydown(ev) {
		if (ev.key !== "/" || !showing || !field) return;
		const tag = String(ev.target?.tagName ?? "").toUpperCase();
		if (tag === "INPUT" || tag === "TEXTAREA") return;
		ev.preventDefault?.();
		field.focus?.();
	}
	globalThis.document?.addEventListener?.("keydown", keydown);
	ctx.subscribe?.((keys) => {
		if (!Array.isArray(keys) || keys.includes("sessions") || keys.includes("activeId")) render();
	});
	render();
	return { render };
}
