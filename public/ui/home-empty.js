// The empty-home welcome: one primary action, a compact three-step block, a
// context line read from real settings, and an honest empty projects state.
// Pure DOM; the caller wires the two actions and owns the project rows.
import { createSetupNotice } from "./setup-notice.js";
import { primaryChoice, stepRows } from "./home-steps.js";

export { STEPS, primaryAction, primaryChoice, stepRows } from "./home-steps.js";

export const NO_PROJECTS = "No projects yet. Choose a project to see its sessions.";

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

/** Host then model, and nothing else: the header states the configuration, never
    the key state or an instruction. The checklist carries the next step and the
    refusal notice carries the reason, so this line reads the same in every state
    and can never go stale once a key is stored. */
export function contextText(settings) {
	const host = hostOf(settings?.baseUrl);
	const model = typeof settings?.model === "string" ? settings.model.trim() : "";
	return [host, model].filter(Boolean).join(" · ");
}

export function contextLine(settings) {
	const text = contextText(settings);
	if (!text) return null;
	const line = element("p", "home-empty-context");
	line.textContent = text;
	return line;
}

/** One row. A done step keeps its number and heading and carries the app's
    existing done pair: `is-done` on the row, the value stricken and muted. The
    strike lives on an inline child, not the grid item: a blockified grid child
    stretches to its column, so decorating it draws the line past the words. */
function stepItem({ index, heading, hint, done }) {
	const item = element("li", done ? "home-empty-step is-done" : "home-empty-step");
	const number = element("span", "home-empty-index");
	number.textContent = index;
	const body = element("span", "home-empty-body");
	const head = element("span", "home-empty-heading");
	head.textContent = heading;
	const text = element("span", "home-empty-text");
	const line = element("span", "home-empty-line");
	line.textContent = hint;
	text.append(line);
	body.append(head, text);
	item.append(number, body);
	// The strike is visual only, so the row states its own state as words too.
	if (done) {
		item.setAttribute("data-done", "true");
		item.setAttribute("aria-label", `${index} ${heading}: ${hint} — done`);
	}
	return item;
}

export function stepList({ project = "", settings = null } = {}) {
	const list = element("ol", "home-empty-steps");
	for (const step of stepRows({ project, settings })) list.append(stepItem(step));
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

/** The whole welcome block; the caller wires the actions and the project rows.
    There is no label override: primaryChoice owns both halves of the action. */
export function welcome(settings, { project = "" } = {}) {
	const { command, label } = primaryChoice(settings);
	const section = element("section", "onboarding home-empty");
	section.setAttribute("aria-label", "Welcome to perch");
	const heading = element("p", "onboarding-title");
	heading.textContent = "Welcome to perch.";
	section.append(heading);
	const context = contextLine(settings);
	if (context) section.append(context);
	const steps = stepList({ project, settings });
	section.append(steps);
	const actions = element("div", "home-empty-actions");
	const action = button("onboarding-action primary home-empty-primary", label);
	const draft = button("onboarding-draft home-empty-draft", "Draft a session");
	action.dataset.command = command;
	actions.append(action, draft);
	section.append(actions);
	// One line, in the page from the start: its text changes, so a live region
	// announces it reliably; it is never a transcript note.
	const line = element("p", "onboarding-line");
	line.setAttribute("role", "status");
	line.hidden = true;
	return { section, action, draft, line, steps, command };
}
