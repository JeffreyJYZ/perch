// The three-way session view: a filter over the same list, never a second list.
// Native radios give arrow-key navigation and one tab stop for the group; each
// label sits immediately after its input so :checked + label can style it.

export const RECENT_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_VIEWS = ["all", "recent", "unread"];

export function normalizeView(value) {
	return SESSION_VIEWS.includes(value) ? value : "all";
}

function activeAt(session) {
	const value = Number(session.updatedAt ?? session.createdAt);
	return Number.isFinite(value) ? value : 0;
}

function hasUnread(marker) {
	if (marker == null || marker === false) return false;
	const count = Number(marker);
	return Number.isFinite(count) ? count > 0 : Boolean(marker);
}

/** Pure: the view narrows the same sessions before the text filter runs. */
export function filterByView(sessions, view, unread = {}, now = Date.now()) {
	if (view === "recent") {
		const cutoff = now - RECENT_MS;
		return sessions.filter((s) => activeAt(s) >= cutoff);
	}
	if (view === "unread") return sessions.filter((s) => hasUnread(unread[s.id]));
	return sessions.slice();
}

export const EMPTY_ALL = "No sessions yet. Start one to begin.";

export function emptyMessage(view) {
	if (view === "recent") return "No sessions in the last 7 days. Start a session to see it here.";
	if (view === "unread") return "No unread sessions. Open a session to catch up.";
	return EMPTY_ALL;
}

export function emptyLine(message, ctx) {
	const li = document.createElement("li");
	li.className = "session-empty";
	const copy = document.createElement("span");
	copy.className = "session-empty-copy";
	copy.textContent = message;
	li.append(copy);
	if (ctx?.command) {
		const action = document.createElement("button");
		action.type = "button";
		action.className = "session-empty-action";
		action.textContent = "New session";
		action.addEventListener("click", () => ctx.command("session.new"));
		li.append(action);
	}
	return li;
}

export function mountView(initial, onChange) {
	let view = normalizeView(initial);
	const element = document.createElement("fieldset");
	element.className = "session-view";
	const legend = document.createElement("legend");
	legend.className = "visually-hidden";
	legend.textContent = "Session view";
	element.append(legend);

	const segments = [];
	for (const value of SESSION_VIEWS) {
		const input = document.createElement("input");
		input.type = "radio";
		input.name = "sessionView";
		input.value = value;
		input.className = "session-view-input visually-hidden";
		input.id = "session-view-" + value;
		const label = document.createElement("label");
		label.className = "session-view-segment";
		label.textContent = value[0].toUpperCase() + value.slice(1);
		label.setAttribute("for", input.id);
		input.addEventListener("change", () => {
			if (!input.checked) return;
			view = value;
			sync();
			onChange(value);
		});
		element.append(input, label);
		segments.push({ value, input, label });
	}

	function sync() {
		for (const s of segments) {
			s.input.checked = s.value === view;
			s.label.classList.toggle("is-selected", s.value === view);
		}
	}
	sync();
	return {
		element,
		get: () => view,
		set(next) {
			view = normalizeView(next);
			sync();
		},
	};
}
