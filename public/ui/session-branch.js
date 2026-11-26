// Branch text beside Move in the session menu. A native <dialog> gives focus
// containment and Esc dismissal; every refusal comes from the backend and is
// drawn verbatim in the menu note. The dialog reuses the picker's styled rows.

import { NO_BRANCH } from "./header-facts.js";
import { keysInclude } from "./state-keys.js";

const RUNNING = "a turn is running";

/** One mapping from the answer to the button: an empty branch is a state, not a failure. */
function label(answer) {
	return answer?.branch || NO_BRANCH;
}

function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function option(name, current) {
	const row = document.createElement("button");
	row.type = "button";
	row.className = "project-row session-branch-option";
	row.dataset.branch = name;
	row.setAttribute("aria-label", `Check out ${name}`);
	const label = document.createElement("span");
	label.className = "project-name";
	label.textContent = name;
	row.append(label);
	if (name === current) {
		const mark = document.createElement("span");
		mark.className = "project-time";
		mark.textContent = "current";
		row.append(mark);
	}
	return row;
}

export function mountBranch(row, ctx, note, buttons, active, before) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "session-branch";
	button.textContent = NO_BRANCH;
	button.title = "Show and switch this session's worktree branch";
	button.dataset.title = button.title;
	buttons.push(button);
	if (before) row.insertBefore(button, before);
	else row.appendChild(button);

	const dialog = document.createElement("dialog");
	dialog.className = "project-dialog session-branch-dialog";
	const heading = document.createElement("h2");
	heading.id = "session-branch-title";
	heading.className = "eyebrow";
	heading.textContent = "Branch";
	dialog.setAttribute("aria-labelledby", heading.id);
	const list = document.createElement("div");
	list.className = "project-list";
	list.setAttribute("role", "listbox");
	list.setAttribute("aria-label", "Branches");
	dialog.append(heading, list);
	row.appendChild(dialog);

	let options = [];
	let current = "";

	function close() {
		if (dialog.open) dialog.close();
	}

	async function refresh() {
		const id = active();
		if (!id) {
			button.textContent = NO_BRANCH;
			return;
		}
		try {
			const answer = await ctx.invoke("worktree.branch", { id });
			current = answer?.branch ?? "";
			button.textContent = label(answer);
			button.title = `Branch: ${current || NO_BRANCH} — show and switch this session's worktree branch`;
			ctx.state?.set?.("branch", current);
		} catch {
			button.textContent = NO_BRANCH;
			ctx.state?.set?.("branch", "");
		}
	}

	async function choose(branch) {
		close();
		note.textContent = "";
		if (ctx.state?.get("turn") === "running") {
			note.textContent = RUNNING;
			return;
		}
		const id = active();
		if (!id) return;
		try {
			await ctx.invoke("worktree.checkout", { id, branch });
			await refresh();
			note.textContent = `Switched to ${branch}`;
		} catch (e) {
			note.textContent = reason(e);
		}
	}

	button.addEventListener("click", async () => {
		const id = active();
		if (!id) return;
		note.textContent = "";
		try {
			const answer = await ctx.invoke("worktree.branch", { id });
			current = answer?.branch ?? "";
			button.textContent = label(answer);
			button.title = `Branch: ${current || NO_BRANCH} — show and switch this session's worktree branch`;
			ctx.state?.set?.("branch", current);
			const names = Array.isArray(answer?.branches) ? answer.branches : [];
			options = names.map((name) => {
				const node = option(name, current);
				node.addEventListener("click", () => void choose(name));
				return node;
			});
			if (options[0]) options[0].autofocus = true;
			list.replaceChildren(...options);
			dialog.showModal();
		} catch (e) {
			note.textContent = reason(e);
		}
	});

	ctx.subscribe((keys) => {
		if (keysInclude(keys, "activeId")) void refresh();
	});
	void refresh();
	return { refresh, close, dialog, options: () => options.slice() };
}
