// Pure format helpers for the details modal. Kept apart so the dialog module
// stays under the file cap; no DOM, no bridge, no state.

export function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function stamp(t) {
	return typeof t === "number" && Number.isFinite(t) ? new Date(t).toISOString() : "—";
}

/** One-line summary kept for the header button and existing callers. */
export function formatStats(s) {
	if (!s) return "";
	const names = Object.entries(s.toolCalls ?? {})
		.map(([name, n]) => `${name}×${n}`)
		.join(", ");
	return `${s.turns} turns · ${names || "no calls"} · ${s.failedCalls} failed · ${s.tokensIn} in / ${s.tokensOut} out`;
}

/** First and last event time, straight from the log's millisecond stamps. */
export function formatTimes(s) {
	if (!s) return "";
	return `First ${stamp(s.firstAt)} · Last ${stamp(s.lastAt)}`;
}
