// DOM-only helpers for the global search overlay. No state, no bridge, no styles in JS.
const STYLE_ID = "session-search-styles";

export function reason(error) {
	if (error == null) return "Search failed.";
	return typeof error === "string" ? error : error.message || String(error);
}

export function ensureStyles(doc) {
	if (!doc?.head || !doc.getElementById || doc.getElementById(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/session-search.css";
	doc.head.appendChild(link);
}

/** Highlight the query inside one matched line without ever using innerHTML. */
export function highlighted(doc, line, start, length) {
	const wrap = doc.createElement("span");
	const text = typeof line === "string" ? line : "";
	const at = Number.isInteger(start) && start >= 0 ? Math.min(start, text.length) : 0;
	const end = Math.min(text.length, at + Math.max(0, length));
	if (at > 0) {
		const before = doc.createElement("span");
		before.textContent = text.slice(0, at);
		wrap.appendChild(before);
	}
	const mark = doc.createElement("mark");
	mark.className = "session-search-hit";
	mark.textContent = text.slice(at, end);
	wrap.appendChild(mark);
	if (end < text.length) {
		const after = doc.createElement("span");
		after.textContent = text.slice(end);
		wrap.appendChild(after);
	}
	return wrap;
}

/** Group hits by session in backend order and return the flat row list for keyboard nav. */
export function drawResults(doc, results, hits, width, onPick) {
	results.replaceChildren();
	const rowEls = [];
	const groups = new Map();
	for (const hit of hits) {
		if (!groups.has(hit.id)) groups.set(hit.id, []);
		groups.get(hit.id).push(hit);
	}
	for (const group of groups.values()) {
		const first = group[0];
		const box = doc.createElement("div");
		box.className = "session-search-group";
		const header = doc.createElement("div");
		header.className = "session-search-group-title";
		header.textContent = `${first.title} · ${first.worktree}`;
		box.appendChild(header);
		for (const hit of group) {
			const row = doc.createElement("button");
			row.type = "button";
			row.className = "session-search-row";
			row.setAttribute("aria-label", `${hit.title}: ${hit.line}`);
			row.appendChild(highlighted(doc, hit.line, hit.start, width));
			row.addEventListener("click", () => onPick(hit));
			box.appendChild(row);
			rowEls.push(row);
		}
		results.appendChild(box);
	}
	return { rowEls, sessions: groups.size };
}
