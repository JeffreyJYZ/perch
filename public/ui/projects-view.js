// Projects chip in the Sessions pane. Four rail tabs do not fit 176px, so the
// fourth view lives beside All / Recent / Unread. Its rows replace the session
// list only while active; selecting one writes the existing session filter and
// returns to All. No second filter implementation, no rail-tab injection.

import { normalizeProjects, projectRows } from "./projects-data.js";
import { keysInclude } from "./state-keys.js";

/**
 * Adds a Projects radio + label to the session-view fieldset and a row list to
 * the pane. `onSelect(worktree)` is the only bridge to the session list; it sets
 * the existing search field, so there is one filter.
 */
export function mountProjectsView(ctx, elements) {
	const { viewFieldset, sessionList, onSelect } = elements ?? {};
	if (!viewFieldset || !sessionList) return null;

	const children = () => [...viewFieldset.children];
	const chips = [];
	for (const input of children()) {
		if (!input.classList?.contains("session-view-input")) continue;
		const label = children().find(
			(node) => node.classList?.contains("session-view-segment") && node.getAttribute?.("for") === input.id,
		);
		if (label) chips.push({ value: input.value, input, label });
	}

	const input = document.createElement("input");
	input.type = "radio";
	input.name = "sessionView";
	input.value = "projects";
	input.id = "session-view-projects";
	input.className = "session-view-input visually-hidden";
	input.hidden = true;
	const label = document.createElement("label");
	label.className = "session-view-segment";
	label.textContent = "Projects";
	label.setAttribute("for", input.id);
	label.hidden = true;
	viewFieldset.append(input, label);
	chips.push({ value: "projects", input, label });

	const list = document.createElement("ul");
	list.className = "project-list";
	list.setAttribute("aria-label", "Projects");
	list.hidden = true;
	(sessionList.parentNode ?? sessionList.parent)?.append(list);

	function sync(which) {
		for (const chip of chips) {
			chip.input.checked = chip.value === which;
			chip.label.classList.toggle("is-selected", chip.value === which);
		}
	}

	function showRows(active) {
		sessionList.hidden = active;
		list.hidden = !active;
	}

	function backToAll() {
		const all = chips.find((chip) => chip.value === "all");
		sync("all");
		showRows(false);
		if (!all) return;
		all.input.fire?.("change");
		if (all.input.dispatchEvent) all.input.dispatchEvent(new Event("change"));
	}

	input.addEventListener("change", () => {
		if (!input.checked) return;
		sync("projects");
		showRows(true);
		draw();
	});
	for (const chip of chips) {
		if (chip.value === "projects") continue;
		chip.input.addEventListener("change", () => {
			if (!chip.input.checked) return;
			sync(chip.value);
			showRows(false);
		});
	}

	let saved = {};
	let rows = [];

	function rowView(row) {
		const li = document.createElement("li");
		li.className = "project-row";
		li.setAttribute("data-worktree", row.worktree);

		const button = document.createElement("button");
		button.type = "button";
		button.className = "project-select";
		button.title = row.worktree || "Other";
		const name = document.createElement("span");
		name.className = "project-name";
		name.textContent = row.name;
		button.append(name);
		if (row.color) {
			const dot = document.createElement("span");
			dot.className = "project-dot";
			dot.setAttribute("data-color", row.color);
			dot.setAttribute("aria-hidden", "true");
			button.append(dot);
		}
		const path = document.createElement("span");
		path.className = "project-path";
		path.textContent = row.worktree || "Other";
		button.append(path);
		button.addEventListener("click", () => {
			backToAll();
			onSelect?.(row.worktree);
		});

		const count = document.createElement("span");
		count.className = "project-count";
		count.textContent = String(row.count);
		count.setAttribute("aria-label", `${row.count} session${row.count === 1 ? "" : "s"}`);
		li.append(button, count);
		return li;
	}

	function draw() {
		const sessions = ctx.state?.sessions ?? ctx.state?.get?.("sessions") ?? [];
		rows = projectRows(sessions, saved);
		const multiple = rows.length > 1;
		input.hidden = !multiple;
		label.hidden = !multiple;
		if (!multiple && input.checked) backToAll();
		list.replaceChildren();
		if (!rows.length) {
			const empty = document.createElement("li");
			empty.className = "project-empty";
			empty.textContent = "No projects yet. Choose a project to see its sessions.";
			list.append(empty);
			return;
		}
		for (const row of rows) list.append(rowView(row));
	}

	async function refresh() {
		try {
			const answer = await ctx.invoke("projects.list");
			saved = normalizeProjects(answer?.projects);
		} catch {
			saved = {};
		}
		draw();
	}

	ctx.subscribe?.((keys) => {
		if (keysInclude(keys, "sessions")) draw();
	});
	void refresh();
	draw();

	return {
		input,
		label,
		list,
		draw,
		refresh,
		rows: () => rows.slice(),
		stop() {
			input.remove();
			label.remove();
			list.remove();
		},
	};
}
