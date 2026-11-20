// First launch. Shown from real state only: a stored provider key and the session
// list. No dismiss flag, no storage — once a session exists this never renders.

const STEPS = [
	["01", "Add a provider key in settings."],
	["02", "Choose a folder for a new session."],
	["03", "Send a prompt to begin."],
];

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

function panel(rows, label) {
	const section = document.createElement("section");
	section.className = "onboarding";
	section.setAttribute("aria-label", "Welcome to perch");
	const heading = document.createElement("p");
	heading.className = "onboarding-title";
	heading.textContent = "Welcome to perch.";
	const list = document.createElement("ol");
	list.className = "onboarding-steps";
	for (const [index, sentence] of rows) list.append(row(index, sentence));
	const button = document.createElement("button");
	button.type = "button";
	button.className = "onboarding-action primary";
	button.textContent = label;
	section.append(heading, list, button);
	return { section, button };
}

export function mount(root, ctx) {
	function render() {
		if (!root?.replaceChildren) return;
		root.replaceChildren();
		const sessions = ctx.state?.get?.("sessions") ?? [];
		if (sessions.length > 0) return; // a session exists: the empty state belongs to the transcript
		const keyed = Boolean(ctx.state?.get?.("settings")?.keyStored);
		const rows = keyed
			? [["01", "Choose New session and pick a folder to begin."]]
			: STEPS;
		const view = panel(rows, keyed ? "New session" : "Open settings");
		view.button.addEventListener("click", () =>
			ctx.command?.(keyed ? "session.new" : "settings.open"),
		);
		root.append(view.section);
	}

	ctx.subscribe?.((keys) => {
		if (!Array.isArray(keys) || keys.includes("settings") || keys.includes("sessions")) render();
	});
	render();
	return { render };
}
