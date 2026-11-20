// A session's goal lives in its <id>.meta.json beside the log, so it survives a
// reload and travels with the session. It is an optional key on the same file,
// kept out of the typed SessionMeta the rest of the contract reads.

import { readMeta, writeMeta } from "./session-files.ts";

type WithGoal = { goal?: string };

function meta(id: string): ReturnType<typeof readMeta> & WithGoal {
	return readMeta(id) as ReturnType<typeof readMeta> & WithGoal;
}

/** Absent, empty, or an unknown session all read as no goal. */
export function get(id: string): string | undefined {
	try {
		const value = meta(id).goal;
		return typeof value === "string" && value.length > 0 ? value : undefined;
	} catch {
		return undefined;
	}
}

/** Store a trimmed goal and return the stored text. */
export function set(id: string, text: string): string {
	const stored = meta(id);
	stored.goal = text.trim();
	stored.updatedAt = Date.now();
	writeMeta(stored);
	return stored.goal;
}

/** Remove the key rather than leaving an empty string behind. */
export function clear(id: string): void {
	const stored = meta(id);
	delete stored.goal;
	stored.updatedAt = Date.now();
	writeMeta(stored);
}
