import { expect, test } from "bun:test";
import { join } from "node:path";
import type { Found } from "../agent/skills/discover.ts";
import { discover } from "../agent/skills/discover.ts";
import type { Skill } from "../agent/skills/parse.ts";
import { SKILLS_REFUSAL, skillsCommand } from "./skills.ts";

function skill(name: string, description: string): Skill {
	return { name, description, body: "", path: join("/roots", name, "SKILL.md") };
}

function found(skills: Skill[]): Found {
	return { skills, skipped: 0 };
}

test("defaults to the app cwd when worktree is absent or not a string", () => {
	const seen: string[] = [];
	const fake = ((worktree: string) => {
		seen.push(worktree);
		return found([skill("zeta", "Z"), skill("alpha", "A")]);
	}) as typeof discover;
	skillsCommand({}, { discover: fake, cwd: () => "/app" });
	skillsCommand({ worktree: 42 }, { discover: fake, cwd: () => "/app" });
	skillsCommand({ worktree: "/explicit" }, { discover: fake, cwd: () => "/app" });
	expect(seen).toEqual(["/app", "/app", "/explicit"]);
});

test("returns names sorted with description and the skill directory as root", () => {
	const fake = (() => found([skill("zeta", "Z"), skill("alpha", "A")])) as typeof discover;
	const answer = skillsCommand({}, { discover: fake, cwd: () => "/app" });
	expect(answer.ok).toBe(true);
	expect(answer.skills.map((entry) => entry.name)).toEqual(["alpha", "zeta"]);
	expect(answer.skills[0]).toEqual({
		name: "alpha",
		description: "A",
		root: join("/roots", "alpha"),
	});
});

test("an empty sweep answers an empty list, not a refusal", () => {
	const empty = (() => found([])) as typeof discover;
	expect(skillsCommand({}, { discover: empty, cwd: () => "/app" })).toEqual({
		ok: true,
		skills: [],
	});
});

test("a discovery failure refuses with the one sentence", () => {
	const broken = (() => {
		throw new Error("EACCES");
	}) as typeof discover;
	expect(() => skillsCommand({}, { discover: broken, cwd: () => "/app" })).toThrow(
		SKILLS_REFUSAL,
	);
});
