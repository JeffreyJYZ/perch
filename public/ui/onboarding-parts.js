// DOM pieces and pure helpers for the first-launch panel. Kept apart from the
// load/render lifecycle in onboarding.js so each file stays under the line cap.

export const RECENT_LIMIT = 3;
export const REFUSAL = "Recent projects could not be loaded.";
export const ABOUT_REFUSAL = "The launch project could not be loaded.";

const basename = (path) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

/** First usable recent path, else the launch folder passed by the caller. */
export function draftWorktree(entries, launchFolder = "") {
	for (const entry of Array.isArray(entries) ? entries : []) {
		if (entry && typeof entry.worktree === "string" && entry.worktree) return entry.worktree;
	}
	return launchFolder;
}

function button(className, label) {
	const node = document.createElement("button");
	node.type = "button";
	node.className = className;
	node.textContent = label;
	return node;
}

export function projectRow(worktree, start) {
	const node = button("onboarding-project", "");
	node.setAttribute("aria-label", `Start a draft session in ${worktree}`);
	const name = document.createElement("span");
	name.className = "onboarding-project-name";
	name.textContent = basename(worktree);
	const path = document.createElement("span");
	path.className = "onboarding-project-path";
	path.textContent = worktree;
	node.append(name, path);
	node.addEventListener("click", () => start(worktree));
	return node;
}


