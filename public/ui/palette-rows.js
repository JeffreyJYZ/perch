// Row rendering for every palette section: one group head per section, a label line
// that carries the keybinding right-aligned, a muted description under it, and the
// empty copy an unmatched query shows instead of a blank panel.

import { highlight } from "./palette-files.js";

export const EMPTY_HINT = "Try a command name, a session title, or a file path.";

/** The one empty state: the query is echoed verbatim, and the hint says what fits. */
export function emptyState(query) {
	const box = document.createElement("div");
	box.className = "pick-none";
	const copy = document.createElement("span");
	copy.className = "pick-none-copy";
	copy.textContent = `No commands match "${query}".`;
	const hint = document.createElement("span");
	hint.className = "pick-none-hint";
	hint.textContent = EMPTY_HINT;
	box.append(copy, hint);
	return box;
}

function groupHead(section) {
	const head = document.createElement("div");
	head.className = "pick-section eyebrow";
	head.textContent = section;
	return head;
}

function rowNode(entry, index, query, onChoose) {
	const row = document.createElement("div");
	row.className = "pick-row";
	row.id = `palette-row-${index}`;
	row.setAttribute("role", "option");
	row.setAttribute("aria-selected", "false");
	row.setAttribute("aria-label", entry.label);
	const line = document.createElement("span");
	line.className = "pick-row-line";
	const label = document.createElement("span");
	label.className = "pick-label";
	label.setAttribute("aria-hidden", "true");
	highlight(label, entry.label, query);
	line.append(label);
	if (entry.running) {
		const running = document.createElement("span");
		running.className = "pick-running";
		running.textContent = "Running";
		line.append(running);
	}
	if (entry.key) {
		const key = document.createElement("span");
		key.className = "pick-key";
		key.textContent = entry.key;
		line.append(key);
	}
	row.append(line);
	if (entry.description) {
		const description = document.createElement("span");
		description.className = "pick-desc";
		description.textContent = entry.description;
		row.append(description);
	}
	row.addEventListener("click", () => onChoose(index));
	return row;
}

/**
 * Draws heads and rows; the returned elements line up with `entries` by index, so a
 * click on row N runs the same entry the arrow keys count to. A section head is
 * emitted once even when its rows arrive in more than one run.
 */
export function drawRows(list, entries, query, onChoose) {
	if (!entries.length) {
		list.replaceChildren(emptyState(query));
		return [];
	}
	const rowEls = [];
	const nodes = [];
	const headed = new Set();
	entries.forEach((entry, index) => {
		if (!headed.has(entry.section)) {
			headed.add(entry.section);
			nodes.push(groupHead(entry.section));
		}
		const row = rowNode(entry, index, query, onChoose);
		rowEls.push(row);
		nodes.push(row);
	});
	list.replaceChildren(...nodes);
	return rowEls;
}

/**
 * The first or last selectable index, for Home and End. Reference rows carry no
 * action, so the walk steps over them exactly as the arrow keys do; an all-reference
 * list answers -1 and the selection stays put.
 */
export function extremeIndex(entries, last) {
	let index = last ? entries.length - 1 : 0;
	while (index >= 0 && index < entries.length && entries[index]?.reference) {
		index += last ? -1 : 1;
	}
	return index >= 0 && index < entries.length ? index : -1;
}

/**
 * Mark a scroller only while more content sits past its far edge. "block"
 * (the default) measures what is below; "inline" measures what is to the right
 * of a sideways scroller. The mark is removed at the end of the run, so it
 * never claims content already on screen.
 */
export function trackOverflow(list, cls = "pick-scrolls", axis = "block") {
	const inline = axis === "inline";
	const extent = inline ? "scrollWidth" : "scrollHeight";
	const viewport = inline ? "clientWidth" : "clientHeight";
	const offset = inline ? "scrollLeft" : "scrollTop";
	const remaining = list[extent] - (list[offset] ?? 0) - list[viewport];
	list.classList.toggle(cls, remaining > 1);
}
