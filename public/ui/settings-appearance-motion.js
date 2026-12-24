// Motion half of the Appearance group. Rail owns settings-appearance.js, so this sibling keeps
// the two lanes in separate files. The checkbox writes the attribute on change for immediate
// feedback; `read()` returns the boolean that rides the settings.save patch.

import { applyMotion } from "./motion.js";

const ID = "reduce-motion";

export function mountAppearanceMotion() {
	const element = document.createElement("section");
	element.className = "field settings-appearance-motion";
	element.id = "section-appearance-motion";

	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Reduce motion";
	label.setAttribute("for", ID);

	const input = document.createElement("input");
	input.type = "checkbox";
	input.className = "field-input field-checkbox";
	input.setAttribute("id", ID);
	input.setAttribute("aria-label", "Reduce motion");
	const hintId = `${ID}-hint`;
	input.setAttribute("aria-describedby", hintId);

	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("id", hintId);
	hint.textContent = "Turns off transitions, the running pulse and the streaming caret.";

	input.addEventListener("change", () => applyMotion(input.checked === true));
	element.append(label, input, hint);

	return {
		element,
		input,
		render(settings) {
			input.checked = settings?.reduceMotion === true;
			applyMotion(input.checked);
		},
		read() {
			return { reduceMotion: input.checked === true };
		},
	};
}
