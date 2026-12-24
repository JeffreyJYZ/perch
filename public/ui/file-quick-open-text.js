// Copy and error formatting for the quick-open panel, kept beside the dialog it fills.

export const EMPTY_QUERY_HINT = "Type a path to filter files.";
export const NO_MATCHES_HINT = "No matches. Try a different file name.";
export const SELECTED_HINT = "Press Enter to open the selected file.";

export const reason = (value) =>
	value == null
		? "Search failed."
		: typeof value === "string"
			? value
			: value.message || String(value);
