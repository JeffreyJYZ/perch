// DOM pieces and pure helpers for the first-launch panel. Kept apart from the
// load/render lifecycle in onboarding.js so each file stays under the line cap.

export const STEPS = [
	["01", "Add a provider key in settings."],
	["02", "Choose a folder for a new session."],
	["03", "Send a prompt to begin."],
];

export const RECENT_LIMIT = 3;
export const REFUSAL = "Recent projects could not be loaded.";
export const ABOUT_REFUSAL = "The launch folder could not be loaded.";

const basename = (path) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

/** First usable recent path, else the launch folder passed by the caller. */
export function draftWorktree(entries, launchFolder = "") {
	for (const entry of Array.isArray(entries) ? entries : []) {
		if (entry && typeof entry.worktree === "string" && entry.worktree) return entry.worktree;
	}
	return launchFolder;
}

function row(index, sentence) {
	const li = document.createElement("li");
	li.className = "onboarding-step";
	const marker = document.createElement("span");
	marker.className = "onboarding-index";
	marker.textContent = index;
	const text = document.createElement("span");
	text.className = "onboarding-text";
	text.textContent = sentence;
	li.append(marker, text);
	return li;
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

export function panel(rows, label) {
	const section = document.createElement("section");
	section.className = "onboarding";
	section.setAttribute("aria-label", "Welcome to perch");
	const heading = document.createElement("p");
	heading.className = "onboarding-title";
	heading.textContent = "Welcome to perch.";
	const list = document.createElement("ol");
	list.className = "onboarding-steps";
	for (const [index, sentence] of rows) list.append(row(index, sentence));

	const actions = document.createElement("div");
	actions.className = "onboarding-actions";
	const action = button("onboarding-action primary", label);
	const draft = button("onboarding-draft", "Start a draft session");
	actions.append(action, draft);

	const projects = document.createElement("div");
	projects.className = "onboarding-projects";
	const title = document.createElement("p");
	title.className = "onboarding-projects-title";
	title.textContent = "Projects";
	const rowsHost = document.createElement("div");
	rowsHost.className = "onboarding-project-rows";
	projects.append(title, rowsHost);

	// One line, in the page from the start: its text changes, so a live region
	// announces it reliably; it never becomes a transcript note.
	const line = document.createElement("p");
	line.className = "onboarding-line";
	line.setAttribute("role", "status");
	line.hidden = true;

	section.append(heading, list, actions, projects, line);
	return { section, action, draft, rowsHost, line };
}
