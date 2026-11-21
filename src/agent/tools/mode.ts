// Composer mode, and the one predicate the tool loop and its tests share. Plan is a
// real restriction: a mutating call is refused where tools run, and the refusal is
// the tool result the model reads. Prompt wording alone would only suggest it.
//
// `mode.ts` imports nothing, so the store, the protocol and the loop can all name it.

import type { ToolMode } from "../../protocol.ts";

/** Tools that can change the worktree or run the machine, and so never run in Plan. */
export const MUTATING_TOOLS = ["write", "edit", "patch", "bash", "execute"] as const;
const MUTATING = new Set<string>(MUTATING_TOOLS);

/** Never throws. A hand-edited settings file or a stale page falls back to build. */
export function toolModeOf(value: unknown): ToolMode {
	return value === "plan" ? "plan" : "build";
}

/**
 * The single decision point. Shell commands, patches and file writes are mutating;
 * read, glob, grep, search, fetch, todo, skill, ask, jobs and schedule are not.
 * A tool absent from MUTATING_TOOLS is read-only until it is named there.
 */
export function isMutatingTool(name: string): boolean {
	return MUTATING.has(name);
}

/** The tool result and card text for a refused call: clear, and it names Plan. */
export function planRefusal(name: string): string {
	return `Plan mode refused the "${name}" tool: Plan is read-only, so file writes, edits, patches, shell commands and code execution do not run. Read-only tools still work. Switch the composer to Build to run it.`;
}

/** The file keeps only the non-default mode; every other save carries it forward. */
export function modePatch(patch: object, current: ToolMode): { mode?: ToolMode } {
	const mode = "mode" in patch ? toolModeOf((patch as { mode?: unknown }).mode) : current;
	return mode === "plan" ? { mode } : {};
}
