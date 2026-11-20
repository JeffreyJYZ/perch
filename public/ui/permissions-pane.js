// Tool approvals: a three-way auto-approve mode and a comma-separated always-allowed list.
// Kept in its own pane so settings.js stays under the file cap, like keybinds-pane/mcp-pane.

const MODES = [
	["off", "off — ask every time"],
	["readOnly", "readOnly — skip read-only tools"],
	["all", "all — skip every card"],
];

export function mount() {
	const element = document.createElement("div");
	element.className = "field perm-field";
	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Tool approvals";
	const mode = document.createElement("select");
	mode.className = "field-input";
	mode.setAttribute("aria-label", "Auto-approve mode");
	for (const [value, caption] of MODES) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = caption;
		mode.append(option);
	}
	const list = document.createElement("input");
	list.type = "text";
	list.className = "field-input";
	list.setAttribute("aria-label", "Always-allowed tools");
	list.placeholder = "comma-separated tool names";
	const hint = document.createElement("p");
	hint.className = "field-hint perm-help";
	hint.setAttribute("aria-live", "polite");
	hint.textContent = "These names skip the question in any mode; unknown names are ignored.";
	element.append(label, mode, list, hint);

	function render(settings) {
		const permissions = settings?.permissions || {};
		const chosen =
			permissions.autoApprove === "readOnly" || permissions.autoApprove === "all"
				? permissions.autoApprove
				: "off";
		if (document.activeElement !== mode) mode.value = chosen;
		const names = Array.isArray(permissions.alwaysAllowed) ? permissions.alwaysAllowed.join(", ") : "";
		if (document.activeElement !== list) list.value = names;
	}

	function read() {
		return {
			autoApprove: mode.value,
			alwaysAllowed: list.value
				.split(",")
				.map((name) => name.trim())
				.filter(Boolean),
		};
	}

	return { element, render, read };
}
