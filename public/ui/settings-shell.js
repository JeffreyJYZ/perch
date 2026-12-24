// Tool shell section. Only the agent's bash tool reads this setting; the composer and
// the pty terminal keep their own shells. The select changes a patch, never submits the form.
export const TOOL_SHELL_CHOICES = [
	["sh", "sh"],
	["bash", "bash"],
	["zsh", "zsh"],
];

export function mountShell() {
	const wrap = document.createElement("div");
	wrap.className = "field settings-shell";
	wrap.id = "section-shell";

	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Tool shell";
	label.setAttribute("for", "tool-shell");

	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.id = "tool-shell-hint";
	hint.textContent = "Shell for the agent's bash tool. Applies to the next tool call.";

	const select = document.createElement("select");
	select.className = "field-input";
	select.setAttribute("id", "tool-shell");
	select.setAttribute("aria-describedby", "tool-shell-hint");
	for (const [value, text] of TOOL_SHELL_CHOICES) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = text;
		select.append(option);
	}

	// The hint follows the control it describes, like every other field in the pane.
	wrap.append(label, select, hint);

	return {
		element: wrap,
		render(settings) {
			const value = settings?.toolShell;
			select.value = value === "bash" || value === "zsh" ? value : "sh";
		},
		read() {
			return select.value === "bash" || select.value === "zsh" ? select.value : "sh";
		},
	};
}
