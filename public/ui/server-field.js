// The loopback-server toggle for the settings pane. Kept in its own small module so the
// pane's save carries the flag instead of letting settings.save silently drop it.
// The state line is the checkbox's description: a status value, never a label on its own.
let nextId = 0;

export function serverField() {
	const id = `settings-server-${++nextId}`;
	const wrap = document.createElement("div");
	wrap.className = "field settings-server-field";
	const head = document.createElement("h3");
	head.className = "label";
	head.textContent = "Loopback server";
	const row = document.createElement("div");
	row.className = "settings-server-row";
	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Accept local requests";
	label.setAttribute("for", `${id}-toggle`);
	const input = document.createElement("input");
	input.type = "checkbox";
	input.className = "field-input field-checkbox";
	input.setAttribute("id", `${id}-toggle`);
	input.setAttribute("aria-label", "Loopback server");
	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("id", `${id}-hint`);
	hint.textContent = "Accept local HTTP requests from the next launch onward.";
	const state = document.createElement("p");
	state.className = "field-hint connect-status";
	state.setAttribute("id", `${id}-state`);
	state.setAttribute("aria-live", "polite");
	state.textContent = "Server: off";
	input.setAttribute("aria-describedby", `${id}-hint ${id}-state`);
	row.append(label, input);
	wrap.append(head, row, hint, state);
	return { wrap, input, state };
}