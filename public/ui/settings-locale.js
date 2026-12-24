// Language section. The select owns the value; theme.js is the only place that writes
// lang and dir, so no component can disagree with the page about reading direction.
import { LOCALES } from "./theme.js";

export function mountLocale() {
	const wrap = document.createElement("div");
	wrap.className = "field settings-locale";
	wrap.id = "section-locale";
	// The label is the card head, not a wrapper: a label that contains its own
	// control paints its head hairline under that control, dividing nothing.
	const label = document.createElement("label");
	label.className = "field-label";
	label.setAttribute("for", "settings-locale");
	label.textContent = "Language";
	const select = document.createElement("select");
	select.className = "field-input";
	select.setAttribute("id", "settings-locale");
	select.setAttribute("aria-label", "Language");
	for (const { value, label: text } of LOCALES) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = text;
		select.append(option);
	}
	wrap.append(label, select);

	return {
		element: wrap,
		render(settings) {
			select.value = settings?.locale || "auto";
		},
		read() {
			return select.value;
		},
	};
}
