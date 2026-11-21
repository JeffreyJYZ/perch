// projects.json sits beside settings.json: { [worktree]: { name?, color? } }.
// Writes go through the same whole-file replace as settings, so a crash leaves
// either the old map or the new one, never a torn file.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileExists, getDataDir, writeJsonAtomic } from "./paths.ts";
import { list as listSessions } from "./session.ts";

/** The only three accent tokens a project dot may use. */
export const PROJECT_COLORS = ["blue", "green", "amber"] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

export interface Project {
	name?: string;
	color?: ProjectColor;
}

export type Projects = Record<string, Project>;

export function projectsPath(): string {
	return join(getDataDir(), "projects.json");
}

/** A corrupt or hand-edited file drops bad entries; it never breaks the rail. */
export function list(): Projects {
	const path = projectsPath();
	if (!fileExists(path)) return {};
	try {
		const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
		if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
		const out: Projects = {};
		for (const [worktree, value] of Object.entries(parsed as Record<string, unknown>)) {
			if (!worktree || value === null || typeof value !== "object" || Array.isArray(value)) continue;
			const raw = value as Record<string, unknown>;
			const entry: Project = {};
			if (typeof raw.name === "string" && raw.name.trim()) entry.name = raw.name.trim();
			if (PROJECT_COLORS.includes(raw.color as ProjectColor)) entry.color = raw.color as ProjectColor;
			if (Object.keys(entry).length > 0) out[worktree] = entry;
		}
		return out;
	} catch {
		return {};
	}
}

export interface SavePatch {
	worktree?: unknown;
	name?: unknown;
	/** Present means apply; an unknown token clears the dot instead of storing junk. */
	color?: unknown;
}

/**
 * The worktree must be one the session list knows. Empty names clear the saved
 * name so the rail falls back to the folder basename; an empty record is removed.
 */
export function save(patch: SavePatch): Projects {
	const worktree = typeof patch.worktree === "string" ? patch.worktree : "";
	if (!worktree || !listSessions().some((session) => session.worktree === worktree)) {
		throw new Error("projects.save needs a known worktree");
	}
	const current = list();
	const next: Project = { ...(current[worktree] ?? {}) };
	if ("name" in patch) {
		const name = typeof patch.name === "string" ? patch.name.trim() : "";
		if (name) next.name = name;
		else delete next.name;
	}
	if ("color" in patch) {
		if (PROJECT_COLORS.includes(patch.color as ProjectColor)) next.color = patch.color as ProjectColor;
		else delete next.color;
	}
	if (Object.keys(next).length > 0) current[worktree] = next;
	else delete current[worktree];
	writeJsonAtomic(projectsPath(), current);
	return current;
}
