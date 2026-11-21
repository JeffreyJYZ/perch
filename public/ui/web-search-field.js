// Web search endpoint. Split from settings.js to respect the 200-line cap.
// The store is the only validator: a plain text field lets its exact refusal reach the pane.

export function mountWebSearch() {
	const element = document.createElement("section");
	element.className = "field web-search";

	const heading = document.createElement("h3");
	heading.className = "label";
	heading.textContent = "Web search";

	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Search endpoint";

	const input = document.createElement("input");
	input.type = "text";
	input.className = "field-input";
	input.setAttribute("aria-label", "Search endpoint");
	input.setAttribute("aria-describedby", "search-endpoint-hint");
	input.autocomplete = "url";
	input.autocapitalize = "none";
	input.autocorrect = "off";
	input.spellcheck = false;

	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.id = "search-endpoint-hint";
	hint.textContent = "Leave empty to use the built-in endpoint.";

	element.append(heading, label, input, hint);

	return {
		element,
		render(s) {
			if (document.activeElement !== input) input.value = s.searchEndpoint || "";
		},
		read() {
			return input.value.trim();
		},
	};
}
