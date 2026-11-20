/** Caps and the exact refusal sentences, shared by the tool, the page command and the tests. */
export const MAX_PER_SESSION = 20;
export const MAX_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;

export const REFUSAL = {
	past: "Scheduled time is in the past.",
	tooFar: "Scheduled time is more than 30 days out.",
	emptyPrompt: "Schedule needs a non-empty prompt.",
	cap: `Schedule cap of ${MAX_PER_SESSION} entries per session reached; cancel one first.`,
	when: "Schedule needs a time like +30m, +2h, +1d or an ISO timestamp.",
	session: "Schedule needs a session id.",
	op: 'Schedule op must be "list", "add" or "cancel".',
	noScheduler: "Scheduling is not configured.",
	unknown: (id: string) => `No schedule "${id}".`,
} as const;

export const DROPPED_NOTE = "Scheduled prompt dropped: session no longer exists.";
export const EXPIRED_NOTE = "Scheduled prompt expired while the app was closed and was dropped.";
