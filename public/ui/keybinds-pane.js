// One field per bindable action. The grammar and the refusal sentences belong to
// keymap.js in the store, so this pane only collects chords and shows what the
// store said. Split from settings.js to keep both files under the line cap.

import { BINDABLE, DEFAULT_CHORDS } from "./keymap.js";

export function mount(ctx) {
	const element = document.createElement("div");
	element.className = "field keybinds";
	const title = document.createElement("label");
	title.className = "field-label";
	title.textContent = "Keyboard shortcuts";
	element.append(title);

	const inputs = {};
	for (const action of BINDABLE) {
		const row = document.createElement("div");
		row.className = "keybind-row";
		const label = document.createElement("label");
		label.className = "field-label";
		label.textContent = action;
		const input = document.createElement("input");
		input.type = "text";
		input.className = "field-input";
		input.placeholder = DEFAULT_CHORDS[action] || "unbound";
		input.setAttribute("aria-label", `Keybind for ${action}`);
		row.append(label, input);
		element.append(row);
		inputs[action] = input;
	}

	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("aria-live", "polite");
	element.append(hint);

	function render() {
		const settings = ctx.state?.settings;
		const chords = settings?.keybinds?.chords ?? DEFAULT_CHORDS;
		for (const action of BINDABLE) {
			if (document.activeElement !== inputs[action]) inputs[action].value = chords[action] ?? "";
		}
		hint.textContent = (settings?.keybinds?.refusals ?? []).join(" ");
	}

	function read() {
		const out = {};
		for (const action of BINDABLE) out[action] = inputs[action].value.trim();
		return out;
	}

	ctx.subscribe(render);
	render();
	return { element, read, render, hint };
}
