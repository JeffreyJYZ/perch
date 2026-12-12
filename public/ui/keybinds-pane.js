// One field per bindable action. The grammar and the refusal sentences belong to
// keymap.js in the store, so this pane only collects chords and shows what the
// store said. Split from settings.js to keep both files under the line cap.

import {
	BINDABLE,
	DEFAULT_CHORDS,
	chordFromEvent,
	chordText,
	normalizeTable,
	storedChord,
} from "./keymap-catalog.js";
import { actionLabel, format, parse, resolveTable } from "./keymap.js";

// The card head already says "Keyboard shortcuts", so this row names the action
// its chord performs instead of repeating the pane's own title.
const ROW_LABELS = { shortcuts: "Show cheat sheet" };

/** The words this pane draws for an action's row. */
export function rowLabel(action) {
	return ROW_LABELS[action] ?? actionLabel(action);
}

export function mount(ctx) {
	const element = document.createElement("div");
	element.className = "field keybinds";
	const title = document.createElement("label");
	title.className = "field-label";
	title.textContent = "Keyboard shortcuts";
	element.append(title);

	const controls = {};
	for (const action of BINDABLE) {
		const labelText = rowLabel(action);
		const row = document.createElement("div");
		row.className = "keybind-row";
		const label = document.createElement("label");
		label.className = "field-label";
		label.textContent = labelText;
		const input = document.createElement("input");
		input.type = "text";
		input.className = "field-input";
		input.placeholder = chordText(DEFAULT_CHORDS[action]) || "unbound";
		input.setAttribute("aria-label", `Keybind for ${labelText}`);
		const record = document.createElement("button");
		record.type = "button";
		record.className = "keybind-record";
		record.textContent = "Record";
		record.setAttribute("aria-label", `Record ${labelText}`);
		const unbind = document.createElement("button");
		unbind.type = "button";
		unbind.className = "keybind-unbind";
		unbind.textContent = "Unbind";
		unbind.setAttribute("aria-label", `Unbind ${labelText}`);
		row.append(label, input, record, unbind);
		element.append(row);
		controls[action] = { input, record, unbind };
	}

	const reset = document.createElement("button");
	reset.type = "button";
	reset.className = "keybind-reset";
	reset.textContent = "Reset all";
	reset.setAttribute("aria-label", "Reset all keybinds");
	const capture = document.createElement("p");
	capture.className = "keybind-capture";
	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("aria-live", "polite");
	element.append(reset, capture, hint);

	let recording = null;
	let before = "";

	function values() {
		const out = {};
		for (const action of BINDABLE) out[action] = controls[action].input.value.trim();
		return out;
	}

	/** Only overrides ride the save patch; an empty patch clears the whole table. */
	function read() {
		const current = values();
		const out = {};
		for (const action of BINDABLE) {
			if (current[action] === chordText(DEFAULT_CHORDS[action])) continue;
			out[action] = storedChord(current[action]);
		}
		return out;
	}

	function save(message) {
		ctx.command?.("settings.save", { keybinds: read() });
		hint.textContent = message;
	}

	function stop() {
		if (recording) {
			controls[recording].record.textContent = "Record";
			controls[recording].record.focus();
		}
		recording = null;
		before = "";
	}

	function fail(text) {
		hint.textContent = text; // the store's sentence, verbatim
		stop();
	}

	for (const action of BINDABLE) {
		const labelText = rowLabel(action);
		const { input, record, unbind } = controls[action];
		record.addEventListener("click", () => {
			if (recording) stop();
			recording = action;
			before = input.value;
			record.textContent = "Recording…";
			record.focus();
			capture.textContent = "";
			hint.textContent = `Press a chord for ${labelText}; Esc cancels.`;
		});
		record.addEventListener("keydown", (event) => {
			if (recording !== action) return;
			event.preventDefault?.();
			event.stopPropagation?.();
			if (event.key === "Escape" || event.key === "Esc") {
				input.value = before; // Esc leaves the draft and the saved table alone
				capture.textContent = "";
				hint.textContent = `Recording ${labelText} cancelled.`;
				stop();
				return;
			}
			const text = chordFromEvent(event);
			if (!text) {
				hint.textContent = `A chord holds mod, ctrl, alt or shift; Esc cancels.`;
				return;
			}
			let chord;
			try {
				chord = format(parse(text));
			} catch (error) {
				capture.textContent = `Captured ${text} for ${labelText}`;
				fail(`${text} is not a chord: ${error.message}`);
				return;
			}
			capture.textContent = `Captured ${chord} for ${labelText}`; // shown before it is written
			const { refusals } = resolveTable(normalizeTable({ ...values(), [action]: chord }));
			if (refusals.length) {
				fail(refusals.join(" "));
				return;
			}
			input.value = chord;
			stop();
			save(`${chord} now answers ${labelText}.`);
		});
		unbind.addEventListener("click", () => {
			if (recording) stop();
			input.value = "";
			capture.textContent = `${labelText} unbound`;
			save(`${labelText} answers nothing.`);
		});
	}

	reset.addEventListener("click", () => {
		if (recording) stop();
		for (const action of BINDABLE) controls[action].input.value = chordText(DEFAULT_CHORDS[action]);
		capture.textContent = "Every shortcut restored";
		save("All shortcuts reset.");
	});

	function render() {
		const settings = ctx.state?.settings;
		const chords = settings?.keybinds?.chords ?? DEFAULT_CHORDS;
		if (!recording) {
			for (const action of BINDABLE) {
				controls[action].input.value = chordText(chords[action] ?? DEFAULT_CHORDS[action]);
			}
		}
		hint.textContent = (settings?.keybinds?.refusals ?? []).join(" ");
	}

	ctx.subscribe(render);
	render();
	return { element, read, render, hint, capture, reset, controls };
}
