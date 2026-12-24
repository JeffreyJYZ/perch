import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	chmodSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capture, forgetSnapshot } from "./snapshot.ts";
import { restore } from "./restore.ts";

let dir: string;

function git(...args: string[]): string {
	const run = Bun.spawnSync(["git", ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
	return new TextDecoder().decode(run.stdout);
}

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
	dir = mkdtempSync(join(tmpdir(), "perch-restore-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	write("tracked.txt", "old\n");
	write("script.sh", "echo old\n");
	chmodSync(join(dir, "script.sh"), 0o755);
	git("add", "tracked.txt", "script.sh");
	git("commit", "-qm", "base");
	const got = await capture(dir, "s1");
	if (!got.ok) throw new Error(got.reason);
});

afterEach(() => {
	forgetSnapshot("s1");
	rmSync(dir, { recursive: true, force: true });
});

test("restores an edited file and removes a created one, naming both in the exact note", async () => {
	write("tracked.txt", "turn edit\n");
	write("created.txt", "made by the turn\n");
	const got = await restore("s1");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(got.restored).toEqual(["tracked.txt"]);
	expect(got.removed).toEqual(["created.txt"]);
	expect(got.note).toBe(
		'Boundary restore, not a merge: restored "tracked.txt" and removed "created.txt". Hand edits made after that turn were reverted too.',
	);
	expect(read("tracked.txt")).toBe("old\n");
	expect(exists("created.txt")).toBe(false);
});

test("restores bytes written by any tool, with the executable bit", async () => {
	write("script.sh", "echo changed by bash\n");
	chmodSync(join(dir, "script.sh"), 0o644);
	const got = await restore("s1");
	expect(got.ok).toBe(true);
	if (!got.ok) return;
	expect(read("script.sh")).toBe("echo old\n");
	expect(statSync(join(dir, "script.sh")).mode & 0o111).not.toBe(0);
});

test("a hand edit after the turn is reverted too: this is not a merge", async () => {
	write("tracked.txt", "turn edit\n");
	write("tracked.txt", "later hand edit\n");
	const got = await restore("s1");
	expect(got.ok).toBe(true);
	expect(read("tracked.txt")).toBe("old\n");
});

test("refuses with one sentence when there is no snapshot, a turn is running, or nothing changed", async () => {
	expect(await restore("unknown")).toEqual({ ok: false, reason: "no snapshot for this session" });
	expect(await restore("s1", true)).toEqual({ ok: false, reason: "a turn is running" });
	expect(await restore("s1")).toEqual({ ok: false, reason: "nothing changed since the snapshot" });
});

test("restore touches neither the person's index nor their refs", async () => {
	write("tracked.txt", "turn edit\n");
	write("created.txt", "new\n");
	git("add", "created.txt");
	const before = {
		index: readFileSync(join(dir, ".git", "index")),
		head: git("rev-parse", "HEAD"),
		stash: git("stash", "list"),
		count: git("rev-list", "--all", "--count"),
	};
	await restore("s1");
	expect({
		index: readFileSync(join(dir, ".git", "index")),
		head: git("rev-parse", "HEAD"),
		stash: git("stash", "list"),
		count: git("rev-list", "--all", "--count"),
	}).toEqual(before);
});
