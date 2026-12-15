/**
 * Dev-only seeding for the Extensions frame. `PERCH_SEED_SKILLS=<name>` copies one
 * committed SKILL.md fixture into the probe HOME's `.perch/skills/<name>/`, then
 * mirrors the same file into the HOME roots the discovery walker actually sweeps.
 * The walker is untouched; a built bundle refuses before any write.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { HOME_DIRS, PROJECT_DIR } from "./agent/skills/discover.ts";
import { SKILL_FILE, parseSkill } from "./agent/skills/parse.ts";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { fileExists } from "./store/paths.ts";

export const SEED_SKILLS_ENV = "PERCH_SEED_SKILLS";

export type SkillSeedResult = { name?: string; path?: string; reason?: string };

export function seedSkills(options: {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	home?: string;
	say?: (line: string) => void;
} = {}): SkillSeedResult {
	const { value, bundleMarker, say = (line: string) => log.info(line) } = options;
	if (!value) return {};
	const refuse = (reason: string): SkillSeedResult => {
		say(`skills seed refused: ${reason}`);
		return { reason };
	};
	if (bundleMarker) return refuse(`${SEED_SKILLS_ENV} is dev-only; built bundle refused`);
	const FIXTURE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
	if (!FIXTURE.test(value)) return refuse(`${SEED_SKILLS_ENV} needs a fixture name, got "${value}"`);
	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.skills.md`);
	if (!fileExists(source)) return refuse(`no skills fixture named "${value}"`);
	const skill = parseSkill(source);
	if (!skill?.name || !skill.description)
		return refuse(`skills fixture "${value}" needs name and description front matter`);

	const home = options.home ?? process.env.HOME ?? homedir();
	const write = (root: string): string => {
		const path = join(home, root, skill.name!, SKILL_FILE);
		mkdirSync(dirname(path), { recursive: true });
		copyFileSync(source, path);
		return path;
	};
	const path = write(PROJECT_DIR);
	// The walker sweeps HOME_DIRS, never HOME's project dir unless HOME is the worktree.
	for (const root of HOME_DIRS) write(root);
	say(`skills seed: wrote ${skill.name} from ${value}`);
	return { name: skill.name, path };
}

/** The one boot call site: env reads and the bundle guard live here, not in main. */
export function parkSeedSkills(): SkillSeedResult {
	return seedSkills({
		value: process.env[SEED_SKILLS_ENV],
		bundleMarker: builtBundleMarker(),
	});
}
