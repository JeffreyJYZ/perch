// Sound flags for settings.json. Absent means the default (done off, failure and
// approval-ask on), and only non-default values are written, so a legacy file stays byte-identical
// after an unrelated save. Kept apart so settings.ts stays under the 200-line cap.

export interface SoundPatch {
	soundOnDone?: unknown;
	soundOnFail?: unknown;
	soundOnAsk?: unknown;
}

export interface SoundSettings {
	soundOnDone: boolean;
	soundOnFail: boolean;
	soundOnAsk: boolean;
}

type StoredSounds = Partial<SoundSettings>;

/** Defaults apply to a hand-edited file as well as a brand-new one. */
export function readSounds(stored: StoredSounds): SoundSettings {
	return {
		soundOnDone: stored.soundOnDone === true,
		soundOnFail: stored.soundOnFail !== false,
		soundOnAsk: stored.soundOnAsk !== false,
	};
}

/** Presence means apply; absent carries the current value forward. */
export function patchSounds(patch: SoundPatch, current: SoundSettings): {
	current: SoundSettings;
	stored: StoredSounds;
} {
	const soundOnDone = "soundOnDone" in patch ? patch.soundOnDone === true : current.soundOnDone;
	const soundOnFail = "soundOnFail" in patch ? patch.soundOnFail !== false : current.soundOnFail;
	const soundOnAsk = "soundOnAsk" in patch ? patch.soundOnAsk !== false : current.soundOnAsk;
	return {
		current: { soundOnDone, soundOnFail, soundOnAsk },
		stored: {
			...(soundOnDone ? { soundOnDone } : {}),
			...(soundOnFail ? {} : { soundOnFail }),
			...(soundOnAsk ? {} : { soundOnAsk }),
		},
	};
}
