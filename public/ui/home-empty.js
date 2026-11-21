// The empty-home welcome: one primary action, a compact three-step block, a
// context line read from real settings, and an honest empty projects state.
// Pure DOM; the caller wires the two actions and owns the project rows.

export const STEPS = [
	["01", "Choose a folder", "pick the folder a session works in"],
	["02", "Pick a model", "use Settings → Model → Choose…, or the palette's Model command"],
	["03", "Send a prompt", "type and press Enter"],
];

export const NO_PROJECTS = "No projects yet";
export const NO_KEY = "no key stored";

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
export function welcome(settings, actionLabel = "New session") {
	const section = element("section", "onboarding home-empty");
	section.setAttribute("aria-label", "Welcome to perch");
	const heading = element("p", "onboarding-title");
	heading.textContent = "Welcome to perch.";
	section.append(heading);
	const context = contextLine(settings);
	if (context) section.append(context);
	section.append(stepList());
	const actions = element("div", "home-empty-actions");
	const action = button("onboarding-action primary home-empty-primary", actionLabel);
	const draft = button("onboarding-draft home-empty-draft", "Draft a session");
	actions.append(action, draft);
	section.append(actions);
	// One line, in the page from the start: its text changes, so a live region
	// announces it reliably; it is never a transcript note.
	const line = element("p", "onboarding-line");
	line.setAttribute("role", "status");
	line.hidden = true;
	return { section, action, draft, line };
}
