// Literal, case-insensitive filter for the session rail. No command, no global key:
// `/` stays with the composer, and Escape hands focus back to the list.

export function createSearch(list, redraw) {
	const input = document.createElement("input");
	input.type = "search";
	input.className = "session-filter";
	input.placeholder = "Search sessions";
	input.setAttribute("aria-label", "Search sessions");
	input.setAttribute("autocomplete", "off");
	input.setAttribute("autocorrect", "off");
	input.setAttribute("autocapitalize", "none");
	input.setAttribute("spellcheck", "false");
	list.tabIndex = -1; // focusable on Escape, out of the tab order
	input.addEventListener("input", redraw);
	input.addEventListener("keydown", (ev) => {
		if (ev.key !== "Escape") return;
		ev.preventDefault();
		input.value = "";
		redraw();
		list.focus();
	});
	return input;
}

export function visible(input, sessions) {
	const typed = input.value;
	const query = typed.toLowerCase();
	if (!query) return { typed, query, rows: sessions };
	return {
		typed,
		query,
		rows: sessions.filter((s) =>
			[s.title, s.worktree, s.id].some(
				(field) => typeof field === "string" && field.toLowerCase().includes(query),
			),
		),
	};
}

export function noMatch(typed) {
	const li = document.createElement("li");
	li.className = "session-empty";
	li.textContent = 'No session matches "' + typed + '".';
	return li;
}

export function drawSessions(list, input, sessions, active, row) {
	list.replaceChildren();
	const { typed, query, rows } = visible(input, sessions);
	// The empty state belongs to the transcript, once. A second copy in the rail is the
	// duplication the first real frame showed, so an empty list draws nothing here.
	if (!rows.length) {
		if (query) list.append(noMatch(typed));
		return;
	}
	for (const s of rows) list.append(row(s, s.id === active));
}
