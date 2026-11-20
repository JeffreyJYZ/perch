// Home lane: the quiet landing in the transcript area when sessions exist and
// none is active. Onboarding owns the empty case; the transcript owns the open
// one. No new command: a row reuses the rail's session.select → openSession path.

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

function panel(ctx, sessions) {
	const nav = document.createElement("nav");
	nav.className = "home";
	nav.setAttribute("aria-label", LABEL);
	const label = document.createElement("p");
	label.className = "home-label";
	label.textContent = LABEL;
	const list = document.createElement("ul");
	list.className = "home-list";
	for (const session of sessions.slice(0, MAX_ROWS)) list.append(sessionRow(ctx, session));
	const actions = document.createElement("div");
	actions.className = "home-actions";
	const start = ghost("New session");
	const folder = ghost("Open folder…");
	start.addEventListener("click", () => ctx.command?.(NEW));
	folder.addEventListener("click", () => ctx.command?.(NEW));
	actions.append(start, folder);
	nav.append(label, list, actions);
	return nav;
}

export function mount(root, ctx) {
	if (!root?.replaceChildren) return { render() {} };

	function render() {
		const sessions = ctx.state?.get?.("sessions") ?? [];
		const activeId = ctx.state?.get?.("activeId") ?? null;
		if (!sessions.length || activeId != null) {
			root.replaceChildren();
			root.hidden = true;
			return;
		}
		// Only the row that actually held focus before this redraw gets it back.
		// A background state change never pulls focus into the panel.
		const restoreId = focusedId(root);
		root.replaceChildren(panel(ctx, sessions));
		root.hidden = false;
		if (restoreId) findSessionButton(root, restoreId)?.focus?.();
	}

	ctx.subscribe?.((keys) => {
		if (!Array.isArray(keys) || keys.includes("sessions") || keys.includes("activeId")) render();
	});
	render();
	return { render };
}
