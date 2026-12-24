import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../../protocol/commands.ts";
import { redo, restore } from "./restore.ts";
import { capture, forgetSnapshot } from "./snapshot.ts";

// Every test here runs real git work in beforeEach; bun's 5s default is too tight under suite load.
const TEST_TIMEOUT_MS = 15_000;

const ID = "redo-s1";
let dir: string;

function git(...args: string[]): string {
	const run = Bun.spawnSync(["git", ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
	return new TextDecoder().decode(run.stdout);
}

const bytes = (name: string) => readFileSync(join(dir, name));
const read = (name: string): string => readFileSync(join(dir, name), "utf8");
const write = (name: string, text: string): void => writeFileSync(join(dir, name), text);
const exists = (name: string): boolean => {
	try {
		statSync(join(dir, name));
		return true;
	} catch {
		return false;
	}
};

beforeEach(async () => {
	dir = mkdtempSync(join(tmpdir(), "perch-redo-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	write("tracked.txt", "old\n");
	git("add", "tracked.txt");
	git("commit", "-qm", "base");
	const got = await capture(dir, ID);
	if (!got.ok) throw new Error(got.reason);
});

afterEach(() => {
	forgetSnapshot(ID);
	rmSync(dir, { recursive: true, force: true });
});

test("redo restores the exact pre-undo bytes, including a file undo removed", async () => {
	write("tracked.txt", "turn edit\n");
	write("made.txt", "made by the turn\n");
	const beforeUndoTracked = bytes("tracked.txt");
	const beforeUndoMade = bytes("made.txt");
	const undone = await restore(ID);
	expect(undone.ok).toBe(true);
	expect(read("tracked.txt")).toBe("old\n");
	expect(exists("made.txt")).toBe(false);

	const redone = await redo(ID);
	expect(redone.ok).toBe(true);
	if (!redone.ok) return;
	expect(readFileSync(join(dir, "tracked.txt"))).toEqual(beforeUndoTracked);
	expect(readFileSync(join(dir, "made.txt"))).toEqual(beforeUndoMade);
	expect(redone.note.startsWith("Redo put the tree back the way undo found it:")).toBe(true);
}, TEST_TIMEOUT_MS);

test("a second redo says nothing to redo", async () => {
	write("tracked.txt", "v1\n");
	expect((await restore(ID)).ok).toBe(true);
	expect((await redo(ID)).ok).toBe(true);
	expect(await redo(ID)).toEqual({ ok: false, reason: "nothing to redo" });
}, TEST_TIMEOUT_MS);

test("a running turn refuses redo without touching the worktree", async () => {
	write("tracked.txt", "v1\n");
	expect((await restore(ID)).ok).toBe(true);
	expect(await redo(ID, true)).toEqual({ ok: false, reason: "a turn is running" });
	expect(read("tracked.txt")).toBe("old\n");
}, TEST_TIMEOUT_MS);

test("a new turn clears the redo stack: prompt calls capture first", async () => {
	write("tracked.txt", "v1\n");
	expect((await restore(ID)).ok).toBe(true);
	await capture(dir, ID);
	expect(await redo(ID)).toEqual({ ok: false, reason: "nothing to redo" });
}, TEST_TIMEOUT_MS);

test("forgetting a session drops its redo stack too", async () => {
	write("tracked.txt", "v1\n");
	expect((await restore(ID)).ok).toBe(true);
	forgetSnapshot(ID);
	expect(await redo(ID)).toEqual({ ok: false, reason: "nothing to redo" });
}, TEST_TIMEOUT_MS);

test("the redo stack keeps only the last ten trees", async () => {
	for (let i = 1; i <= 12; i++) {
		write("tracked.txt", `v${i}\n`);
		expect((await restore(ID)).ok).toBe(true);
	}
	for (let i = 0; i < 10; i++) expect((await redo(ID)).ok).toBe(true);
	expect(await redo(ID)).toEqual({ ok: false, reason: "nothing to redo" });
}, TEST_TIMEOUT_MS);

test("redo is a callable page command", () => {
	expect(COMMANDS).toContain("redo");
}, TEST_TIMEOUT_MS);
