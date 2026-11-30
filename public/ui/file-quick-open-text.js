// Copy and error formatting for the quick-open panel, kept beside the dialog it fills.

export const QUERY_HINT = "Type to search files in this session.";

export const reason = (value) =>
	value == null
		? "Search failed."
		: typeof value === "string"
			? value
			: value.message || String(value);
