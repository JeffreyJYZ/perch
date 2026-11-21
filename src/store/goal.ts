// A session's goal lives in its <id>.meta.json beside the log, so it survives a
// reload and travels with the session. It is an optional key on the same file,
// kept out of the typed SessionMeta the rest of the contract reads. The value is
// `{ text, paused }`; a bare string from an older meta reads as an unpaused goal.

import { readMeta, writeMeta } from "./session-files.ts";

export interface Goal {
	text: string;
	paused: boolean;
}

type Stored = string | { text?: unknown; paused?: unknown } | undefined;
type WithGoal = { goal?: Stored };

function meta(id: string): ReturnType<typeof readMeta> & WithGoal {
	return readMeta(id) as ReturnType<typeof readMeta> & WithGoal;
}

/** Normalise both the current object form and the legacy plain-string form. */
function normalize(raw: Stored): Goal | undefined {
	if (typeof raw === "string") return raw.length > 0 ? { text: raw, paused: false } : undefined;
	if (!raw || typeof raw.text !== "string" || raw.text.length === 0) return undefined;
	return { text: raw.text, paused: raw.paused === true };
}

/** Absent, empty, or an unknown session all read as no goal. */
export function get(id: string): Goal | undefined {
	try {
		return normalize(meta(id).goal);
	} catch {
		return undefined;
	}
}

/** Store a trimmed, unpaused goal and return the stored value. */
export function set(id: string, text: string): Goal {
	const stored = meta(id);
	const goal: Goal = { text: text.trim(), paused: false };
	stored.goal = goal;
	stored.updatedAt = Date.now();
	writeMeta(stored);
	return goal;
}

/** Flip the pause flag on an existing goal; a missing goal stays missing. */
export function pause(id: string, paused: boolean): Goal | undefined {
	const stored = meta(id);
	const current = normalize(stored.goal);
	if (!current) return undefined;
	current.paused = paused;
	stored.goal = current;
	stored.updatedAt = Date.now();
	writeMeta(stored);
	return current;
}

/** Remove the key rather than leaving an empty goal behind. */
export function clear(id: string): void {
	const stored = meta(id);
	delete stored.goal;
	stored.updatedAt = Date.now();
	writeMeta(stored);
}
