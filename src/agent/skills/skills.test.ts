import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ancestorsFromRoot, discover, discoverIn, PROJECT_DIR, skillRoots } from "./discover.ts";
import { MAX_BODY_BYTES, parseSkill, SKILL_FILE } from "./parse.ts";

let base: string;
beforeEach(() => {
	base = mkdtempSync(join(tmpdir(), "perch-skills-"));
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

function writeSkill(root: string, dir: string, opts: { name?: string; description?: string; body: string }): string {
	const folder = join(root, dir);
	mkdirSync(folder, { recursive: true });
	const front = ["---"];
	if (opts.name !== undefined) front.push(`name: ${opts.name}`);
	if (opts.description !== undefined) front.push(`description: ${opts.description}`);
	front.push("---");
	const path = join(folder, SKILL_FILE);
	writeFileSync(path, `${front.join("\n")}\n${opts.body}\n`);
	return path;
}

test("skillRoots sweeps app, home dirs, then project dirs root-to-worktree", () => {
	const worktree = join(base, "deep", "worktree");
	const appSkills = join(base, "app-skills");
	const home = join(base, "home");
	const roots = skillRoots(worktree, { appSkills, home });
	expect(roots.slice(0, 3)).toEqual([
		appSkills,
		join(home, ".agents/skills"),
		join(home, ".claude/skills"),
	]);
	expect(roots[roots.length - 1]).toBe(join(worktree, PROJECT_DIR));
	expect(roots.length).toBe(3 + ancestorsFromRoot(worktree).length);
});

test("roots walk runs from the filesystem root down to the worktree", () => {
	const chain = ancestorsFromRoot(join(base, "a", "b"));
	expect(chain[0]).toBe("/");
	expect(chain[chain.length - 1]).toBe(join(base, "a", "b"));
	for (let index = 1; index < chain.length; index++) {
		expect(dirname(chain[index]!)).toBe(chain[index - 1]);
	}
});

test("nearest root wins a duplicate name, later in the sweep", () => {
	const far = join(base, "far");
	const near = join(base, "near");
	writeSkill(far, "deploy", { name: "deploy", body: "FAR BODY" });
	writeSkill(near, "deploy", { name: "deploy", body: "NEAR BODY" });
	const found = discoverIn([far, near]);
	expect(found.skills).toHaveLength(1);
	expect(found.skills[0]!.body).toBe("NEAR BODY");
});

test("a worktree .perch/skills beats the same name in a parent .perch/skills", () => {
	const worktree = join(base, "worktree");
	const parent = join(base, "parent");
	writeSkill(join(parent, PROJECT_DIR), "review", { name: "review", body: "PARENT" });
	writeSkill(join(worktree, PROJECT_DIR), "review", { name: "review", body: "WORKTREE" });
	const found = discoverIn([join(parent, PROJECT_DIR), join(worktree, PROJECT_DIR)]);
	expect(found.skills[0]!.body).toBe("WORKTREE");
});

test("discover uses skillRoots and reports skills with no front matter as skipped", () => {
	const worktree = join(base, "wt");
	const home = join(base, "empty-home");
	writeSkill(join(worktree, PROJECT_DIR), "good", { name: "good", body: "ok" });
	const stray = join(worktree, PROJECT_DIR, "stray");
	mkdirSync(stray, { recursive: true });
	writeFileSync(join(stray, SKILL_FILE), "just prose, no front matter");
	const found = discover(worktree, { home, roots: [join(worktree, PROJECT_DIR)] });
	expect(found.skills.map((skill) => skill.name)).toEqual(["good"]);
	expect(found.skipped).toBe(1);
});

test("front matter parses name, quoted description and body; a missing name falls back to the dir", () => {
	const path = join(base, "quoted", SKILL_FILE);
	mkdirSync(join(base, "quoted"), { recursive: true });
	writeFileSync(path, '---\ndescription: "say hi"\nname: greet\n---\n  hello there  \n');
	expect(parseSkill(path)).toEqual({
		name: "greet",
		description: "say hi",
		body: "hello there",
		path,
	});
	const fallback = writeSkill(base, "folder-name", { body: "body" });
	expect(parseSkill(fallback)!.name).toBe("folder-name");
	expect(parseSkill(fallback)!.description).toBeUndefined();
});

test("a > description folds its indented lines into one string", () => {
	const path = join(base, "folded", SKILL_FILE);
	mkdirSync(join(base, "folded"), { recursive: true });
	writeFileSync(
		path,
		"---\nname: folded\ndescription: >\n  Stop and check this skill\n  before answering questions.\n---\nbody\n",
	);
	const skill = parseSkill(path)!;
	expect(skill.description).toBe("Stop and check this skill before answering questions.");
	expect(skill.description).not.toContain("\n");
});

test("a | description keeps the newline between its indented lines", () => {
	const path = join(base, "literal", SKILL_FILE);
	mkdirSync(join(base, "literal"), { recursive: true });
	writeFileSync(path, "---\nname: literal\ndescription: |\n  first line\n  second line\n---\nbody\n");
	expect(parseSkill(path)!.description).toBe("first line\nsecond line");
});

test(">- and |- strip the chomp indicator and the trailing line break", () => {
	const folded = join(base, "strip-folded", SKILL_FILE);
	const literal = join(base, "strip-literal", SKILL_FILE);
	mkdirSync(join(base, "strip-folded"), { recursive: true });
	mkdirSync(join(base, "strip-literal"), { recursive: true });
	writeFileSync(folded, "---\ndescription: >-\n  first\n  second\n---\nbody\n");
	writeFileSync(literal, "---\ndescription: |-\n  first\n  second\n---\nbody\n");
	expect(parseSkill(folded)!.description).toBe("first second");
	expect(parseSkill(literal)!.description).toBe("first\nsecond");
	for (const path of [folded, literal]) {
		expect(parseSkill(path)!.description).not.toContain(">-");
		expect(parseSkill(path)!.description).not.toContain("|-");
		expect(parseSkill(path)!.description!.endsWith("\n")).toBe(false);
	}
});

test("a body over 64 KiB is cut on a character boundary with the cut named", () => {
	const path = join(base, "huge", SKILL_FILE);
	mkdirSync(join(base, "huge"), { recursive: true });
	writeFileSync(path, `---\nname: huge\n---\n${"x".repeat(MAX_BODY_BYTES + 100)}\n`);
	const skill = parseSkill(path)!;
	expect(Buffer.byteLength(skill.body.slice(0, MAX_BODY_BYTES), "utf8")).toBe(MAX_BODY_BYTES);
	expect(skill.body).toContain(`${path} is ${MAX_BODY_BYTES + 100} bytes of body`);
	expect(skill.body).toContain(`only the first ${MAX_BODY_BYTES} were read`);
});
