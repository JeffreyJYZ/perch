// Turn-sound flags for settings.json. Absent means the default (done off, failure
// on), and only non-default values are written, so a legacy file stays byte-identical
// after an unrelated save. Kept apart so settings.ts stays under the 200-line cap.

export interface SoundPatch {
	soundOnDone?: unknown;
	soundOnFail?: unknown;
}

export interface SoundSettings {
	soundOnDone: boolean;
	soundOnFail: boolean;
}

type StoredSounds = Partial<SoundSettings>;

/** Defaults apply to a hand-edited file as well as a brand-new one. */
export function readSounds(stored: StoredSounds): SoundSettings {
	return {
		soundOnDone: stored.soundOnDone === true,
		soundOnFail: stored.soundOnFail !== false,
	};
}

/** Presence means apply; absent carries the current value forward. */
export function patchSounds(patch: SoundPatch, current: SoundSettings): {
	current: SoundSettings;
	stored: StoredSounds;
} {
	const soundOnDone = "soundOnDone" in patch ? patch.soundOnDone === true : current.soundOnDone;
	const soundOnFail = "soundOnFail" in patch ? patch.soundOnFail !== false : current.soundOnFail;
	return {
		current: { soundOnDone, soundOnFail },
		stored: {
			...(soundOnDone ? { soundOnDone } : {}),
			...(soundOnFail ? {} : { soundOnFail }),
		},
	};
}
