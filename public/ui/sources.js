// Sources pane: file paths the active session's tools touched, derived only from
// the transcript items already in state. No backend command of its own. A row
// hands its path to the Files tab's existing viewer, never a second reader.

import { keysInclude } from "./state-keys.js";

const EDIT_TOOLS = new Set(["write", "edit", "patch"]);
const READ_TOOLS = new Set(["read"]);

/** One row per path. Edited rows sort first, then the busiest, then by path. */
export function touchedPaths(items) {
	const byPath = new Map();
	for (const item of Array.isArray(items) ? items : []) {
		if (item?.kind !== "tool") continue;
		const tool = typeof item.name === "string" ? item.name : "";
		const path = typeof item.target === "string" ? item.target : "";
		if (!path) continue;
		const edited = EDIT_TOOLS.has(tool);
		if (!edited && !READ_TOOLS.has(tool)) continue; // a glob is not a file
		const row = byPath.get(path) ?? { path, count: 0, edited: false };
		row.count += 1;
		if (edited) row.edited = true;
		byPath.set(path, row);
	}
	return [...byPath.values()].sort(
		(a, b) => Number(b.edited) - Number(a.edited) || b.count - a.count || a.path.localeCompare(b.path),
	);
}

/** The right-aligned marker: the verb, then how many calls touched the path. */
export function marker(row) {
	return `${row.edited ? "edited" : "read"} ${row.count}`;
}

/** `openPath(path, button)` is the Files viewer seam supplied by app.js. */
export function mount(host, ctx, { openPath } = {}) {
	if (!host) return null;
	const list = document.createElement("ul");
	list.className = "source-list";
	list.setAttribute("aria-label", "Files touched in this session");
	const empty = document.createElement("p");
	empty.className = "source-empty";
	empty.textContent = "No files touched yet. Run a turn to see files here.";
	host.append(list, empty);

	function draw() {
		const rows = touchedPaths(ctx.state?.get("items"));
		empty.hidden = rows.length !== 0;
		list.replaceChildren(
			...rows.map((row) => {
				const li = document.createElement("li");
				li.className = "source-row";
				const button = document.createElement("button");
				button.type = "button";
				button.className = "source-path";
				button.textContent = row.path;
				button.title = row.path;
				const count = document.createElement("span");
				count.className = "source-count";
				count.textContent = marker(row);
				button.addEventListener("click", () => openPath?.(row.path, button));
				li.append(button, count);
				return li;
			}),
		);
	}

	ctx.subscribe?.((keys) => {
		// A session switch resets items and activeId; either change recomputes from
		// the items now in state, so the old session's rows cannot linger.
		if (keysInclude(keys, "items") || keysInclude(keys, "activeId")) draw();
	});
	draw();
	return { draw };
}
