// Copy and error formatting for the quick-open panel, kept beside the dialog it fills.

export const QUERY_HINT = "Press Enter to open the selected file.";

export const reason = (value) =>
	value == null
		? "Search failed."
		: typeof value === "string"
			? value
			: value.message || String(value);
