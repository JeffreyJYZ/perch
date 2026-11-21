import { afterEach, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { GIT_MISSING, gitBinary, pinGitBinary, resetGitBinary, resolveGit } from "./git-binary.ts";
import { git } from "./git-run.ts";

const made: string[] = [];

afterEach(() => {
	for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
	resetGitBinary();
});

function scratch(): string {
	const dir = mkdtempSync(join(tmpdir(), "perch-gitbin-"));
	made.push(dir);
	return dir;
}

test("a git on PATH wins and comes back as an absolute path", () => {
	const dir = scratch();
	const file = join(dir, process.platform === "win32" ? "git.exe" : "git");
	writeFileSync(file, "");
	chmodSync(file, 0o755);
	const found = resolveGit({ path: dir, fallbacks: [] });
	expect(found).toBe(file);
	expect(isAbsolute(found ?? "")).toBe(true);
});

test("a PATH with no git falls back to /usr/bin/git, never a bare name", () => {
	const dir = scratch();
	const asked: string[] = [];
	const found = resolveGit({
		path: dir,
		exists: (file) => {
			asked.push(file);
			return file === "/usr/bin/git";
		},
	});
	expect(found).toBe("/usr/bin/git");
	expect(asked).toContain("/usr/bin/git");
	expect(found).not.toBe("git");
});

test("the fallbacks are tried in the documented order", () => {
	const exists = (file: string): boolean => file === "/usr/bin/git" || file === "/opt/homebrew/bin/git";
	expect(resolveGit({ path: "", exists })).toBe("/usr/bin/git");
	expect(resolveGit({ path: "", exists: (file) => file === "/usr/local/bin/git" })).toBe(
		"/usr/local/bin/git",
	);
	expect(resolveGit({ path: "", fallbacks: [], exists: () => false })).toBeNull();
});

test("no git anywhere is null, and a run names it instead of ENOENT", async () => {
	pinGitBinary(null);
	const run = await git(scratch(), ["--version"]);
	expect(run.code).toBeNull();
	expect(run.reason).toBe(GIT_MISSING);
	expect(GIT_MISSING).toContain("git is unavailable");
	expect(run.reason).not.toContain("ENOENT");
	expect(run.reason).not.toContain("posix_spawn");
});

test("the resolved binary is cached until reset and runs without a shell", async () => {
	pinGitBinary("/opt/homebrew/bin/git");
	expect(gitBinary()).toBe("/opt/homebrew/bin/git");
	resetGitBinary();
	expect(gitBinary()).toBe(resolveGit());
	expect(gitBinary() === null || isAbsolute(gitBinary() ?? "")).toBe(true);
	const run = await git(scratch(), ["--version"]);
	expect(run.code).toBe(0);
	expect(run.stdout).toContain("git version");
});
