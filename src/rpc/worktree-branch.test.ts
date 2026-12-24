import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { writeMeta } from "../store/session-files.ts";
import { extraCommands } from "./extra.ts";

let dir: string;
let repo: string;
let running = false;

function command(args: string[]): string {
	const run = Bun.spawnSync(["git", "-C", repo, ...args], { stdout: "pipe", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${run.stderr.toString()}`);
	return run.stdout.toString().trim();
}

function handlers() {
	return extraCommands(
		{ running: () => running, queueItems: () => [] } as never,
		() => ({ baseUrl: "", apiKey: "", model: "" }),
		{ reconcile: async () => {} } as never,
	);
}

beforeEach(() => {
	running = false;
	dir = mkdtempSync(join(tmpdir(), "perch-wbranch-"));
	repo = join(dir, "repo");
	Bun.spawnSync(["git", "init", "-q", "-b", "main", repo]);
	command(["config", "user.email", "t@t.test"]);
	command(["config", "user.name", "test"]);
	writeFileSync(join(repo, "file.txt"), "one\n");
	command(["add", "."]);
	command(["commit", "-q", "-m", "init"]);
	command(["branch", "dev"]);
	setDataDir(dir);
	writeMeta({ id: "s1", title: "t", worktree: repo, model: "", createdAt: 1, updatedAt: 1 });
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("both names are in the command contract", () => {
	expect(COMMANDS).toContain("worktree.branch");
	expect(COMMANDS).toContain("worktree.checkout");
});

test("worktree.branch answers through the handler with the session id", async () => {
	const answer = (await handlers()["worktree.branch"]({ id: "s1" })) as {
		ok: boolean;
		branch: string;
		branches: string[];
	};
	expect(answer).toEqual({ ok: true, branch: "main", branches: ["main", "dev"] });
});

test("worktree.checkout passes the chosen branch and the running flag", async () => {
	const answer = (await handlers()["worktree.checkout"]({ id: "s1", branch: "dev" })) as {
		ok: boolean;
		branch: string;
	};
	expect(answer).toEqual({ ok: true, branch: "dev" });
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("dev");
});

test("the handler refuses a mid-turn checkout without touching the branch", async () => {
	running = true;
	await expect(handlers()["worktree.checkout"]({ id: "s1", branch: "dev" })).rejects.toThrow(
		"a turn is running",
	);
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
});

test("the handler refuses an uncommitted change before checkout", async () => {
	writeFileSync(join(repo, "file.txt"), "changed\n");
	await expect(handlers()["worktree.checkout"]({ id: "s1", branch: "dev" })).rejects.toThrow(
		"the worktree has uncommitted changes; commit or stash first",
	);
	expect(command(["rev-parse", "--abbrev-ref", "HEAD"])).toBe("main");
});
