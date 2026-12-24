// The raw Appearance inputs (theme select, font-size number field), split out of settings.js so
// both files stay under the line cap. Each builder returns the wrapper to append plus the control
// refs settings.js reads and writes during render/submit.
import { FONT_MAX, FONT_MIN } from "./theme.js";

export function themeField() {
	const wrap = document.createElement("div");
	wrap.className = "field";
	const labelEl = document.createElement("label");
	labelEl.className = "field-label";
	labelEl.textContent = "Theme";
	const select = document.createElement("select");
	select.className = "field-input";
	select.setAttribute("aria-label", "Theme");
	for (const value of ["dark", "light"]) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = value;
		select.append(option);
	}
	wrap.append(labelEl, select);
	return { wrap, select };
}

export function fontField() {
	const wrap = document.createElement("div");
	wrap.className = "field";
	const labelEl = document.createElement("label");
	labelEl.className = "field-label";
	labelEl.textContent = "Font size";
	const input = document.createElement("input");
	input.type = "number";
	input.min = String(FONT_MIN);
	input.max = String(FONT_MAX);
	input.step = "1";
	input.className = "field-input";
	input.setAttribute("aria-label", `Font size (${FONT_MIN}–${FONT_MAX})`);
	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("aria-live", "polite");
	wrap.append(labelEl, input, hint);
	return { wrap, input, hint };
}
