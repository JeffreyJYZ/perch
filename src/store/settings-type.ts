// Font family and composer spellcheck. Mono and off are today's behaviour: both keys are
// absent by default, so an older settings file stays byte-identical after an unrelated save.
// Kept apart so settings.ts stays under the 200-line cap.

export type FontFamily = "mono" | "system";

export interface TypeSettings {
	fontFamily: FontFamily;
	spellcheck: boolean;
}

export interface TypePatch {
	/** Present means apply; anything but "system" is the mono default. */
	fontFamily?: unknown;
	/** Present means apply; only literal true turns spellcheck on. */
	spellcheck?: unknown;
}

/** A hand-edited file cannot select a fourth font: anything else is mono. */
export function fontFamilyOf(value: unknown): FontFamily {
	return value === "system" ? "system" : "mono";
}

/** Off unless the key is explicitly true. */
export function spellcheckOf(value: unknown): boolean {
	return value === true;
}

/** The page always sees an effective choice, even for a legacy file. */
export function readType(stored: Partial<TypeSettings>): TypeSettings {
	return {
		fontFamily: fontFamilyOf(stored.fontFamily),
		spellcheck: spellcheckOf(stored.spellcheck),
	};
}

/** Presence carries the saved value forward; a default writes no key. */
export function patchType(patch: TypePatch, current: TypeSettings): Partial<TypeSettings> {
	const fontFamily = "fontFamily" in patch ? fontFamilyOf(patch.fontFamily) : current.fontFamily;
	const spellcheck = "spellcheck" in patch ? spellcheckOf(patch.spellcheck) : current.spellcheck;
	return {
		...(fontFamily === "mono" ? {} : { fontFamily }),
		...(spellcheck ? { spellcheck } : {}),
	};
}
