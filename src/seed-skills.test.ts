import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverIn, HOME_DIRS, PROJECT_DIR } from "./agent/skills/discover.ts";
import { SKILL_FILE, parseSkill } from "./agent/skills/parse.ts";
import { seedSkills } from "./seed-skills.ts";

const FIXTURES = join(import.meta.dir, "fixtures");
let home: string;
beforeEach(() => {
	home = mkdtempSync(join(tmpdir(), "perch-seed-skills-"));
});
afterEach(() => {
	rmSync(home, { recursive: true, force: true });
});

function run(value: string, extra: Record<string, unknown> = {}) {
	return seedSkills({ value, fixturesDir: FIXTURES, home, say: () => {}, ...extra });
}

test("the committed fixture is a SKILL.md discovery accepts", () => {
	const source = join(FIXTURES, "capture.skills.md");
	const text = readFileSync(source, "utf8");
	expect(text.startsWith("---\n")).toBe(true);
	expect(text).toContain("name: geometry-audit");
	expect(text).toContain("description:");
	const skill = parseSkill(source);
	expect(skill?.name).toBe("geometry-audit");
	expect(skill?.description).toContain("geometry");
	expect(skill?.body).toContain("computed style");
});

test("seedSkills writes one skill under .perch/skills/<name> and mirrors it into HOME roots", () => {
	const result = run("capture");
	expect(result.name).toBe("geometry-audit");
	const primary = join(home, PROJECT_DIR, "geometry-audit", SKILL_FILE);
	expect(result.path).toBe(primary);
	expect(existsSync(primary)).toBe(true);
	for (const root of HOME_DIRS) {
		const mirrored = join(home, root, "geometry-audit", SKILL_FILE);
		expect(existsSync(mirrored)).toBe(true);
		expect(readFileSync(mirrored, "utf8")).toBe(readFileSync(primary, "utf8"));
	}
	// The untouched walker sees exactly one skill through the HOME roots it sweeps.
	const found = discoverIn(HOME_DIRS.map((root) => join(home, root)));
	expect(found.skills.map((skill) => skill.name)).toEqual(["geometry-audit"]);
	expect(found.skills[0]!.description).toContain("geometry");
});

test("seedSkills refuses before any write on bundle, bad name, missing fixture, bad fixture or no value", () => {
	expect(run("capture", { bundleMarker: "built" }).reason).toContain("dev-only");
	expect(run("../capture").reason).toContain("fixture name");
	expect(run("absent").reason).toContain("no skills fixture");
	expect(seedSkills({ fixturesDir: FIXTURES, home, say: () => {} })).toEqual({});
	expect(existsSync(join(home, PROJECT_DIR))).toBe(false);
	// A SKILL.md without front matter is skipped by discovery, so it must not be seeded.
	writeFileSync(join(home, "bad.skills.md"), "no front matter");
	expect(seedSkills({ value: "bad", fixturesDir: home, home, say: () => {} }).reason).toContain(
		"name and description",
	);
	expect(existsSync(join(home, PROJECT_DIR))).toBe(false);
});
