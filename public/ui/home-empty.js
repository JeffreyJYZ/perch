// The empty-home welcome: one primary action, a compact three-step block, a
// context line read from real settings, and an honest empty projects state.
// Pure DOM; the caller wires the two actions and owns the project rows.
import { SETUP_ACTION, createSetupNotice } from "./setup-notice.js";

export const STEPS = [
	["01", "Choose a project", "Set where this session runs"],
	["02", "Pick a model", "Open Settings to choose one"],
	["03", "Send a prompt", "Type below and press Enter"],
];

export const NO_PROJECTS = "No projects yet. Choose a project to see its sessions.";
export const NO_KEY = "No API key stored. Add one in Settings.";

function element(tag, cls) {
	const node = document.createElement(tag);
	node.className = cls;
	return node;
}

/** Host only, never a guessed provider: empty input stays empty. */
export function hostOf(baseUrl) {
	if (typeof baseUrl !== "string") return "";
	const trimmed = baseUrl.trim().replace(/^[a-z]+:\/\//i, "");
	const host = trimmed.split("/")[0];
	return host ?? "";
}

/** Host then model, plus the key truth only when settings actually carry it. */
export function contextText(settings) {
	const host = hostOf(settings?.baseUrl);
	const model = typeof settings?.model === "string" ? settings.model.trim() : "";
	const parts = [host, model].filter(Boolean);
	if (!parts.length) return "";
	if (settings?.keyStored === false) parts.push(NO_KEY);
	return parts.join(" · ");
}

export function contextLine(settings) {
	const text = contextText(settings);
	if (!text) return null;
	const line = element("p", "home-empty-context");
	line.textContent = text;
	return line;
}

export function stepList() {
	const list = element("ol", "home-empty-steps");
	for (const [index, heading, hint] of STEPS) {
		const item = element("li", "home-empty-step");
		const number = element("span", "home-empty-index");
		number.textContent = index;
		const body = element("span", "home-empty-body");
		const head = element("span", "home-empty-heading");
		head.textContent = heading;
		const text = element("span", "home-empty-text");
		text.textContent = hint;
		body.append(head, text);
		item.append(number, body);
		list.append(item);
	}
	return list;
}

/** Key/model refusal, attached to the step that fixes it. Step 02 already says
    where to go and the welcome owns the only action: no second instruction. */
export function stepNotice(notice) {
	const view = createSetupNotice(notice); // the welcome's primary is the one action
	view.box.classList.add("home-step-notice");
	view.title.classList.add("home-step-notice-title");
	view.reason.classList.add("home-step-notice-reason");
	return view.box;
}

export function emptyProjects(text = NO_PROJECTS) {
	const line = element("p", "onboarding-none home-empty-none");
	line.textContent = text;
	return line;
}

export function projectsBlock() {
	const projects = element("div", "onboarding-projects");
	const title = element("p", "onboarding-projects-title");
	title.textContent = "Projects";
	const rowsHost = element("div", "onboarding-project-rows");
	projects.append(title, rowsHost);
	return { projects, rowsHost };
}

function button(cls, label) {
	const node = element("button", cls);
	node.type = "button";
	node.textContent = label;
	return node;
}

/** The whole welcome block; the caller wires the actions and the project rows. */
export function welcome(settings, actionLabel) {
	const label = actionLabel ?? (settings?.keyStored === false ? SETUP_ACTION : "New session");
	const section = element("section", "onboarding home-empty");
	section.setAttribute("aria-label", "Welcome to perch");
	const heading = element("p", "onboarding-title");
	heading.textContent = "Welcome to perch.";
	section.append(heading);
	const context = contextLine(settings);
	if (context) section.append(context);
	const steps = stepList();
	section.append(steps);
	const actions = element("div", "home-empty-actions");
	const action = button("onboarding-action primary home-empty-primary", label);
	const draft = button("onboarding-draft home-empty-draft", "Draft a session");
	actions.append(action, draft);
	section.append(actions);
	// One line, in the page from the start: its text changes, so a live region
	// announces it reliably; it is never a transcript note.
	const line = element("p", "onboarding-line");
	line.setAttribute("role", "status");
	line.hidden = true;
	return { section, action, draft, line, steps };
}
