// The loopback-server toggle for the settings pane. Kept in its own small module so the
// pane's save carries the flag instead of letting settings.save silently drop it.
export function serverField() {
	const wrap = document.createElement("div");
	wrap.className = "field";
	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Loopback server";
	const input = document.createElement("input");
	input.type = "checkbox";
	input.className = "field-input field-checkbox";
	input.setAttribute("aria-label", "Loopback server");
	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.textContent = "Accept local HTTP requests from the next launch onward.";
	wrap.append(label, input, hint);
	return { wrap, input };
}
