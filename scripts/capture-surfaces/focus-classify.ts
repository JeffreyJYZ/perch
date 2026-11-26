/**
 * One frontmost transition, three causes. A transition after the restorer adopted a human switch
 * belongs to the owner and must not fail the matrix; only an unexplained transition is our fault.
 */
export type FocusOutcome = { line: string; failed: boolean };

export function classifyFocus(
	start: string | null | undefined,
	end: string | null | undefined,
	switches: number,
	switchedTo: string | undefined,
): FocusOutcome {
	if (start === end) return { line: "focus unchanged", failed: false };
	if (switches > 0)
		return { line: `focus switched by owner (${switchedTo ?? "unknown"})`, failed: false };
	return {
		line: `focus changed: ${start || "unknown"} -> ${end || "unknown"}`,
		failed: true,
	};
}
