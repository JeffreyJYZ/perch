// The skills page command. One walker lives in agent/skills/discover.ts; this module only
// shapes its answer for the Extensions section, never sweeps the disk a second time.
import { dirname } from "node:path";
import { discover } from "../agent/skills/discover.ts";

type Args = Record<string, unknown>;

export const SKILLS_REFUSAL = "skills.list needs a readable worktree";

export interface ListedSkill {
	name: string;
	description: string;
	/** The directory holding the skill's SKILL.md. */
	root: string;
}

export interface SkillsAnswer {
	ok: true;
	skills: ListedSkill[];
}

type Discover = typeof discover;

export function skillsCommand(
	args: Args,
	options: { discover?: Discover; cwd?: () => string } = {},
): SkillsAnswer {
	const raw = args.worktree;
	const worktree = typeof raw === "string" ? raw : (options.cwd?.() ?? process.cwd());
	try {
		const found = (options.discover ?? discover)(worktree);
		const skills: ListedSkill[] = found.skills
			.map((skill) => ({
				name: skill.name,
				description: skill.description ?? "",
				root: dirname(skill.path),
			}))
			.sort((a, b) => a.name.localeCompare(b.name));
		return { ok: true, skills };
	} catch {
		throw new Error(SKILLS_REFUSAL);
	}
}
