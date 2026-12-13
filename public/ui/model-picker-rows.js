// The model picker's rows: the star, the provider/model id, its current and effort
// labels, one head per group, and the copy an unmatched filter shows. Kept apart
// from the load/save flow so both files stay inside the line cap.

export const NO_MATCH_HINT = "Clear the filter to see every enabled model.";

function el(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}

/** The filter's empty state: the typed query is echoed, the hint names the way back. */
export function noMatch(query) {
	const box = el("div", "pick-none");
	box.append(
		el("span", "pick-none-copy", `No models match "${query}".`),
		el("span", "pick-none-hint", NO_MATCH_HINT),
	);
	return box;
}

export function groupHead(label) {
	return el("div", "pick-section-label", label);
}

/** One option row. `labels` carries `currentLabels(...)`; the caller assigns the id. */
export function modelRow(entry, { starred, labels, onStar, onPick, onEscape }) {
	// Glyph plus aria-pressed: favorite state is never carried by colour alone.
	const star = el("button", "pick-star", starred ? "★" : "☆");
	star.type = "button";
	star.setAttribute("aria-pressed", String(starred));
	star.setAttribute("aria-label", `${starred ? "Unstar" : "Star"} ${entry.id}`);
	star.addEventListener("click", (event) => {
		event.stopPropagation?.();
		onStar();
	});
	const node = el("div", "pick-row pick-model");
	node.setAttribute("role", "option");
	node.setAttribute("aria-selected", "false");
	node.append(star, el("span", "pick-label", entry.id), ...labels);
	node.addEventListener("click", onPick);
	node.addEventListener("keydown", onEscape);
	return node;
}
