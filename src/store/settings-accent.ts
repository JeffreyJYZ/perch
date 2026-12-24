// Accent persistence. The page owns the five labels; this module owns the one JSON
// key. Absent or unknown means "system" and writes nothing, so an old file stays
// byte-identical and the CSS default (green) stays in charge.

import { ACCENTS, type Accent, type AccentChoice } from "../protocol.ts";

export interface AccentSettings {
	accent: AccentChoice;
}

export interface AccentPatch {
	/** Present means apply; an unknown value clears the stored key. */
	accent?: unknown;
}

export function normalizeAccent(raw: unknown): AccentChoice {
	if (typeof raw !== "string") return "system";
	return ACCENTS.includes(raw as Accent) ? (raw as Accent) : "system";
}

export function readAccent(stored: object): AccentSettings {
	return { accent: normalizeAccent("accent" in stored ? stored.accent : undefined) };
}

/** Absence carries the current choice forward; "system" drops the key. */
export function patchAccent(patch: object, current: AccentSettings): Partial<AccentSettings> {
	const accent = "accent" in patch ? normalizeAccent(patch.accent) : current.accent;
	return accent === "system" ? {} : { accent };
}
