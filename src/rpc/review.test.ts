// review.comments, git.status and git.init through the page command handlers.
// Injected data dir and injected git runner: no user data, no spawn, no network.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { readComments } from "../store/review-comments.ts";
import { create } from "../store/session.ts";
import type { GitRun } from "../agent/git/git-run.ts";
import type { GitRunner } from "../store/git-init.ts";
import { gitInitCommand, gitStatusCommand, reviewCommands } from "./review.ts";

const comments = reviewCommands["review.comments"];

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-reviewrpc-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("an unknown session refuses review.comments verbatim", () => {
	expect(() => comments({ id: "nope", op: "list", path: "a.ts" })).toThrow(
		"review.comments needs a known session",
	);
});

test("empty text refuses; two adds return two and a reopen lists them", () => {
	const id = create(join(dir, "tree"), "review").id;
	expect(() => comments({ id, path: "a.ts", op: "add", text: "   " })).toThrow(
		"review.comments needs text",
	);
	const first = comments({ id, path: "a.ts", op: "add", text: "one", at: 1 });
	const second = comments({ id, path: "a.ts", op: "add", text: "two", at: 2 });
	expect(second.comments).toHaveLength(2);
	expect(first.comments).toHaveLength(1);
	expect(readComments(id)["a.ts"]).toEqual(second.comments);
	expect(comments({ id, path: "a.ts", op: "list" })).toEqual({
		ok: true,
		comments: second.comments,
	});
});

test("remove deletes one comment and leaves the other", () => {
	const id = create(join(dir, "tree"), "review").id;
	comments({ id, path: "a.ts", op: "add", text: "one", at: 1 });
	comments({ id, path: "a.ts", op: "add", text: "two", at: 2 });
	const answer = comments({ id, path: "a.ts", op: "remove", at: 1 });
	expect(answer.comments).toEqual([{ text: "two", at: 2 }]);
});

test("git.status reports repo state without spawning", () => {
	const tree = join(dir, "tree");
	mkdirSync(tree);
	const id = create(tree, "review").id;
	expect(gitStatusCommand({ id })).toEqual({ ok: true, repo: false });
	mkdirSync(join(tree, ".git"));
	expect(gitStatusCommand({ id })).toEqual({ ok: true, repo: true });
});

test("git.init spawns once through the injected runner", async () => {
	const tree = join(dir, "tree");
	mkdirSync(tree);
	const id = create(tree, "review").id;
	const calls: string[] = [];
	const run: GitRunner = (_cwd, args) => {
		calls.push(args.join(" "));
		return Promise.resolve({ stdout: "", stderr: "", code: 0 } satisfies GitRun);
	};
	expect(await gitInitCommand({ id }, run)).toEqual({ ok: true, path: tree });
	expect(calls).toEqual(["init"]);
});

test("git.init refuses an existing repo before the runner is reached", async () => {
	const tree = join(dir, "tree");
	mkdirSync(tree);
	mkdirSync(join(tree, ".git"));
	const id = create(tree, "review").id;
	const calls: string[] = [];
	const run: GitRunner = (_cwd, args) => {
		calls.push(args.join(" "));
		return Promise.resolve({ stdout: "", stderr: "", code: 0 } satisfies GitRun);
	};
	await expect(gitInitCommand({ id }, run)).rejects.toThrow(
		"git.init needs a folder without a repository",
	);
	expect(calls).toEqual([]);
});
