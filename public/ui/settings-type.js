// Font family and composer spellcheck. Mono is today's stack: no data-font attribute, so
// style.css keeps --ui: var(--mono). System adds one attribute that only swaps --ui; code
// stays mono because those rules name --mono directly. Spellcheck is off unless enabled.

import { setSpellcheck } from "./composer-dom.js";

export const FONT_ATTRIBUTE = "data-font";
export const SYSTEM_FONT = "system";
export const FONT_FAMILIES = [
	{ value: "mono", label: "Mono" },
	{ value: "system", label: "System" },
];

const FONT_ID = "settings-font-family";
const SPELL_ID = "settings-spellcheck";

/** A hand-edited value cannot select a fourth font: anything else is mono. */
export function fontFamilyOf(value) {
	return value === SYSTEM_FONT ? SYSTEM_FONT : "mono";
}

/** Only literal true opts in; a string "true" stays off. */
export function spellcheckOf(value) {
	return value === true;
}

/** One attribute on <html>; the stylesheet owns what it means. Mono removes it. */
export function applyFont(value) {
	const root = typeof document === "undefined" ? null : document.documentElement;
	if (!root || typeof root.setAttribute !== "function") return;
	if (fontFamilyOf(value) === SYSTEM_FONT) root.setAttribute(FONT_ATTRIBUTE, SYSTEM_FONT);
	else root.removeAttribute?.(FONT_ATTRIBUTE);
}

/** Update the shipped composer in place; a bare test root may have no textarea. */
export function applySpellcheck(value) {
	const find = typeof document === "undefined" ? null : document.getElementById;
	const ta = typeof find === "function" ? find.call(document, "prompt") : null;
	setSpellcheck(ta, spellcheckOf(value));
}

/** Both effects, one call for the settings save callback. */
export function applyType(settings) {
	applyFont(settings?.fontFamily);
	applySpellcheck(settings?.spellcheck);
}

export function mountSettingsType() {
	const element = document.createElement("section");
	element.className = "field settings-type";
	element.id = "section-font";

	const fontLabel = document.createElement("label");
	fontLabel.className = "field-label";
	fontLabel.textContent = "Font";
	fontLabel.setAttribute("for", FONT_ID);
	const font = document.createElement("select");
	font.className = "field-input";
	font.setAttribute("id", FONT_ID);
	font.setAttribute("aria-label", "Font");
	for (const choice of FONT_FAMILIES) {
		const option = document.createElement("option");
		option.value = choice.value;
		option.textContent = choice.label;
		font.append(option);
	}
	font.setAttribute("aria-describedby", `${FONT_ID}-hint`);
	const fontHint = document.createElement("p");
	fontHint.className = "field-hint";
	fontHint.setAttribute("id", `${FONT_ID}-hint`);
	fontHint.textContent = "System changes prose and controls; code stays mono.";

	// A row, not a head plus a lone square: label left, control right, like every
	// other toggle in the pane. The visible label is the accessible name.
	const spellRow = document.createElement("div");
	spellRow.className = "settings-type-row";
	const spellLabel = document.createElement("label");
	spellLabel.className = "field-label";
	spellLabel.textContent = "Spellcheck in composer";
	spellLabel.setAttribute("for", SPELL_ID);
	const spell = document.createElement("input");
	spell.type = "checkbox";
	spell.className = "field-input field-checkbox";
	spell.setAttribute("id", SPELL_ID);
	spellRow.append(spellLabel, spell);

	font.addEventListener("change", () => applyFont(font.value));
	spell.addEventListener("change", () => applySpellcheck(spell.checked === true));
	element.append(fontLabel, font, fontHint, spellRow);

	return {
		element,
		render(settings) {
			font.value = fontFamilyOf(settings?.fontFamily);
			spell.checked = spellcheckOf(settings?.spellcheck);
			applyType(settings);
		},
		read() {
			return {
				fontFamily: fontFamilyOf(font.value),
				spellcheck: spell.checked === true,
			};
		},
	};
}
