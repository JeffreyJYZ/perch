// Starred worktree path for settings.json. Absent means no star, and only a
// non-empty string is written, so a legacy file stays byte-identical after an
// unrelated save. Kept apart so settings.ts stays under the 200-line cap.

export interface DefaultWorktreePatch {
	defaultWorktree?: unknown;
}

export interface DefaultWorktreeSettings {
	defaultWorktree: string;
}

/** A hand-edited file with a non-string path resolves to no star. */
export function readDefaultWorktree(stored: object): DefaultWorktreeSettings {
	const value = "defaultWorktree" in stored ? (stored as DefaultWorktreePatch).defaultWorktree : undefined;
	return { defaultWorktree: typeof value === "string" ? value : "" };
}

/** Presence means apply; "" and non-strings clear. Absent carries the current star forward. */
export function patchDefaultWorktree(
	patch: object,
	current: DefaultWorktreeSettings,
): Partial<DefaultWorktreeSettings> {
	const value =
		"defaultWorktree" in patch
			? (patch as DefaultWorktreePatch).defaultWorktree
			: current.defaultWorktree;
	const defaultWorktree = typeof value === "string" ? value : "";
	return defaultWorktree ? { defaultWorktree } : {};
}
