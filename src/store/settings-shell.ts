// Tool shell for settings.json. Only the agent's bash tool reads this; the composer and
// the pty terminal keep their own shells. Absent means sh, so an unrelated save of a
// legacy file stays byte-identical. Kept apart so settings.ts stays under the cap.

import { readFileSync } from "node:fs";
import { fileExists, settingsPath } from "./paths.ts";

export type ToolShell = "sh" | "bash" | "zsh";
export const TOOL_SHELLS: readonly ToolShell[] = ["sh", "bash", "zsh"];

/** The only programs the bash tool may start. An unknown value never reaches spawn. */
export const SHELL_PATH: Record<ToolShell, string> = {
	sh: "/bin/sh",
	bash: "/bin/bash",
	zsh: "/bin/zsh",
};

export interface ShellPatch {
	/** Present means apply; an unknown value falls back to sh. */
	toolShell?: unknown;
}

export interface ShellSettings {
	toolShell: ToolShell;
}

/** A hand-edited file with an unknown choice resolves to sh. */
export function shellOf(value: unknown): ToolShell {
	return TOOL_SHELLS.includes(value as ToolShell) ? (value as ToolShell) : "sh";
}

/** Absolute path for the saved choice; any unknown stored value resolves to /bin/sh. */
export function shellPathOf(value: unknown): string {
	return SHELL_PATH[shellOf(value)];
}

/** Read from disk on every call, so a save applies to the next tool call with no restart. */
export function savedShellPath(): string {
	const path = settingsPath();
	if (!fileExists(path)) return SHELL_PATH.sh;
	try {
		const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
		if (parsed !== null && typeof parsed === "object") {
			return shellPathOf((parsed as ShellPatch).toolShell);
		}
	} catch {
		// An unreadable file yields the safe shell, never a stored value.
	}
	return SHELL_PATH.sh;
}

/** The page sees a resolved choice; the file keeps only non-default keys. */
export function readShell(stored: object): ShellSettings {
	const value = "toolShell" in stored ? (stored as ShellPatch).toolShell : undefined;
	return { toolShell: shellOf(value) };
}

/** Presence means apply; absence carries the current choice forward. sh writes no key. */
export function patchShell(patch: object, current: ShellSettings): Partial<ShellSettings> {
	const value = "toolShell" in patch ? (patch as ShellPatch).toolShell : current.toolShell;
	const toolShell = shellOf(value);
	return toolShell === "sh" ? {} : { toolShell };
}
