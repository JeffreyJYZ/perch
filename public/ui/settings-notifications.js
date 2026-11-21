// Notifications group. The two toggles ride the existing settings.save patch; the
// store supplies the backward-compatible defaults (done off, failure on). Native
// checkboxes keep keyboard and assistive-tech behaviour without a custom control.

const TOGGLES = [
	{
		key: "soundOnDone",
		label: "Sound on turn end",
		hint: "A short chime when a turn finishes, even in the foreground.",
	},
	{
		key: "soundOnFail",
		label: "Sound on failure",
		hint: "A low tone when a turn fails, even in the foreground.",
	},
	{
		key: "soundOnAsk",
		label: "Sound on approval",
		hint: "A low tone when a permission card arrives, even in the foreground.",
	},
];

export function mountNotifications() {
	const element = document.createElement("section");
	element.className = "field settings-notifications";
	element.id = "section-notifications";

	const heading = document.createElement("h3");
	heading.className = "label";
	heading.textContent = "Notifications";
	element.append(heading);

	const inputs = {};
	for (const { key, label: text, hint } of TOGGLES) {
		const row = document.createElement("div");
		row.className = "field";

		const id = `sound-${key}`;
		const label = document.createElement("label");
		label.className = "field-label";
		label.textContent = text;
		label.setAttribute("for", id);

		const input = document.createElement("input");
		input.type = "checkbox";
		input.className = "field-input field-checkbox";
		input.setAttribute("id", id);
		const hintId = `${id}-hint`;
		input.setAttribute("aria-describedby", hintId);

		const help = document.createElement("p");
		help.className = "field-hint";
		help.setAttribute("id", hintId);
		help.textContent = hint;

		row.append(label, input, help);
		element.append(row);
		inputs[key] = input;
	}

	return {
		element,
		render(settings) {
			inputs.soundOnDone.checked = settings?.soundOnDone === true;
			inputs.soundOnFail.checked = settings?.soundOnFail !== false;
			inputs.soundOnAsk.checked = settings?.soundOnAsk !== false;
		},
		read() {
			return {
				soundOnDone: inputs.soundOnDone.checked === true,
				soundOnFail: inputs.soundOnFail.checked === true,
				soundOnAsk: inputs.soundOnAsk.checked === true,
			};
		},
	};
}
