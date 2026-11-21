// DOM builders for the home landing. No state, no command of its own: session
// rows reuse the rail's session.select path through ctx.command.

import { projectColor, projectName, relativeTime } from "./home-groups.js";

const LABEL = "Recent sessions";
const CLOSED_LABEL = "Recently closed";
const NEW = "session.new";
const OPEN = "session.select";

export function within(root, node) {
	if (!node) return false;
	if (typeof root.contains === "function") return root.contains(node);
	for (let n = node; n; n = n.parentNode || n.parent)
		if (n === root) return true;
	return false;
}

export function focusedId(root) {
	const active = globalThis.document?.activeElement;
	if (!within(root, active)) return null;
	return active?.getAttribute?.("data-session-id") ?? null;
}

export function findSessionButton(root, id) {
	const walk = (node) => {
		for (const kid of node.children || []) {
			if (
				kid.tagName === "button" &&
				kid.getAttribute?.("data-session-id") === id
			)
				return kid;
			const hit = walk(kid);
			if (hit) return hit;
		}
		return null;
	};
	return walk(root);
}

export function sessionRow(ctx, session, cls = "home-row") {
	const li = document.createElement("li");
	li.className = cls;
	const button = document.createElement("button");
	button.type = "button";
	button.className = "home-session";
	const id = session.id;
	button.setAttribute("data-session-id", id);
	const title = session.title || "Untitled session";
	const where = projectName(session.worktree);
	const when = relativeTime(session.updatedAt ?? session.createdAt);
	button.setAttribute(
		"aria-label",
		[title, where, when].filter(Boolean).join(", "),
	);
	const name = document.createElement("span");
	name.className = "home-title";
	name.textContent = title;
	const folder = document.createElement("span");
	folder.className = "home-where";
	folder.textContent = where;
	const time = document.createElement("span");
	time.className = "home-when";
	time.textContent = when;
	button.append(name, folder, time);
	button.addEventListener("click", () => ctx.command?.(OPEN, { id }));
	li.append(button);
	return li;
}

export function header(text, cls) {
	const li = document.createElement("li");
	li.className = cls;
	li.textContent = text;
	return li;
}

export function projectHeader(worktree) {
	const li = document.createElement("li");
	li.className = "home-project";
	const name = document.createElement("span");
	name.className = "home-project-name";
	name.textContent = projectName(worktree);
	li.append(name);
	const color = projectColor(worktree);
	if (color) {
		const dot = document.createElement("span");
		dot.className = "project-dot";
		dot.setAttribute("data-color", color);
		dot.setAttribute("aria-hidden", "true");
		li.append(dot);
	}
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

export function panel(ctx, onInput) {
	const nav = document.createElement("nav");
	nav.className = "home";
	nav.setAttribute("aria-label", LABEL);
	const label = document.createElement("p");
	label.className = "home-label";
	label.textContent = LABEL;
	const field = searchField(onInput);
	const list = document.createElement("ul");
	list.className = "home-list";
	const closedLabel = document.createElement("p");
	closedLabel.className = "home-label home-closed-label";
	closedLabel.textContent = CLOSED_LABEL;
	const closed = document.createElement("ul");
	closed.className = "home-closed-list";
	closed.setAttribute("aria-label", CLOSED_LABEL);
	const actions = document.createElement("div");
	actions.className = "home-actions";
	const start = ghost("New session");
	const folder = ghost("Open folder…");
	start.addEventListener("click", () => ctx.command?.(NEW));
	folder.addEventListener("click", () => ctx.command?.(NEW));
	actions.append(start, folder);
	nav.append(label, field, list, closedLabel, closed, actions);
	return { nav, field, list, closed };
}
