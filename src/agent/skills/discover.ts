/** Skill discovery: ordered roots, nearest wins on a duplicate name. No execution, no network. */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { type Skill, parseSkill, SKILL_FILE } from "./parse.ts";

export const PROJECT_DIR = ".perch/skills";
export const HOME_DIRS = [".agents/skills", ".claude/skills"] as const;

export interface Found {
	skills: Skill[];
	skipped: number;
}

export interface DiscoverOptions {
	/** The app's own skills directory, swept first (farthest). */
	appSkills?: string;
	/** Home directory; defaults to the real home. Tests pass a temp dir. */
	home?: string;
	/** Explicit ordered roots; when set, skillRoots returns these verbatim (sandboxes/tests). */
	roots?: string[];
}

/** Roots in sweep order: app, home dirs, then project dirs from the filesystem root down. */
export function skillRoots(worktree: string, options: DiscoverOptions = {}): string[] {
	if (options.roots) return options.roots;
	const roots: string[] = [];
	if (options.appSkills) roots.push(options.appSkills);
	const home = options.home ?? homedir();
	for (const dir of HOME_DIRS) roots.push(join(home, dir));
	for (const dir of ancestorsFromRoot(worktree)) roots.push(join(dir, PROJECT_DIR));
	return roots;
}

/** [filesystem root, ..., worktree] so the nearest project dir is swept last and wins. */
export function ancestorsFromRoot(worktree: string): string[] {
	const chain: string[] = [];
	let cursor = resolve(worktree);
	for (;;) {
		chain.push(cursor);
		const parent = dirname(cursor);
		if (parent === cursor) break;
		cursor = parent;
	}
	return chain.reverse();
}

/** Sweep roots in order; a later (nearer) skill of the same name replaces an earlier one. */
export function discoverIn(roots: string[]): Found {
	const byName = new Map<string, Skill>();
	let skipped = 0;
	for (const root of roots) {
		for (const path of skillFiles(root)) {
			const skill = parseSkill(path);
			if (!skill) {
				skipped++;
				continue;
			}
			byName.set(skill.name, skill); // later root is nearer, so it wins a duplicate name
		}
	}
	return { skills: [...byName.values()], skipped };
}

export function discover(worktree: string, options: DiscoverOptions = {}): Found {
	return discoverIn(skillRoots(worktree, options));
}

export function load(worktree: string, name: string, options: DiscoverOptions = {}): Skill | undefined {
	return discover(worktree, options).skills.find((skill) => skill.name === name);
}

/** The SKILL.md of every directory under root, name-sorted so the sweep ignores disk order. */
function skillFiles(root: string): string[] {
	let entries;
	try {
		entries = readdirSync(root, { withFileTypes: true });
	} catch {
		return [];
	}
	const paths: string[] = [];
	for (const entry of entries) {
		if (!entry.isDirectory()) continue;
		const path = join(root, entry.name, SKILL_FILE);
		if (existsSync(path)) paths.push(path);
	}
	return paths.sort();
}
