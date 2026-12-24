/** The confinement is the feature: a path, a symlink or a size cannot escape the worktree. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listFiles, MAX_READ_BYTES, readFile } from "./files.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import * as sessions from "./store/session.ts";

let data: string;
let worktree: string;
let outside: string;
let id: string;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-files-data-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-files-wt-"));
	outside = mkdtempSync(join(tmpdir(), "perch-files-out-"));
	setDataDir(data);
	mkdirSync(join(worktree, "src"));
	writeFileSync(join(worktree, "src", "a.ts"), "one\ntwo\n");
	writeFileSync(join(worktree, "readme.md"), "hello\n");
	writeFileSync(join(worktree, ".hidden"), "secret\n");
	writeFileSync(join(worktree, "bin.dat"), Buffer.from([0, 1, 2, 3]));
	writeFileSync(join(outside, "secret.txt"), "outside\n");
	id = sessions.create(worktree, "files").id;
});

afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
	rmSync(worktree, { recursive: true, force: true });
	rmSync(outside, { recursive: true, force: true });
});

test("list puts directories first, then names, and hides dotfiles", () => {
	const root = listFiles(id);
	expect(root.path).toBe(".");
	expect(root.entries.map((entry) => entry.name)).toEqual(["src", "bin.dat", "readme.md"]);
	expect(root.entries.map((entry) => entry.kind)).toEqual(["dir", "file", "file"]);
	expect(root.entries.some((entry) => entry.name === "..")).toBe(false);
	expect(listFiles(id, "", true).entries.some((entry) => entry.name === ".hidden")).toBe(true);
});

test("read returns a file's text", () => {
	const read = readFile(id, "src/a.ts");
	expect(read.path).toBe("src/a.ts");
	expect(read.text).toBe("one\ntwo\n");
	expect(read.truncated).toBe(false);
});

test("../ is refused with the named sentence", () => {
	expect(() => readFile(id, "../outside.txt")).toThrow(
		'"../outside.txt" is outside the session worktree.',
	);
	expect(() => listFiles(id, "../../etc")).toThrow(
		'"../../etc" is outside the session worktree.',
	);
});

test("a symlink to a file outside the worktree is refused too", () => {
	symlinkSync(join(outside, "secret.txt"), join(worktree, "link.txt"));
	expect(() => readFile(id, "link.txt")).toThrow('"link.txt" is outside the session worktree.');
});

test("a directory path is not a file", () => {
	expect(() => readFile(id, "src")).toThrow('"src" is not a file.');
});

test("a NUL in the first 8 KiB refuses a binary file", () => {
	expect(() => readFile(id, "bin.dat")).toThrow('"bin.dat" is a binary file.');
});

test("a file above 4 MiB is refused before it is read", () => {
	writeFileSync(join(worktree, "big.txt"), "");
	truncateSync(join(worktree, "big.txt"), 6 * 1024 * 1024);
	expect(() => readFile(id, "big.txt")).toThrow(
		'"big.txt" is 6.0 MiB; files above 4 MiB are not opened.',
	);
});

test("a capped read reports truncated true", () => {
	writeFileSync(join(worktree, "large.txt"), "x".repeat(MAX_READ_BYTES + 1024));
	const read = readFile(id, "large.txt");
	expect(read.truncated).toBe(true);
	expect(read.bytes).toBe(MAX_READ_BYTES);
	expect(read.text).toHaveLength(MAX_READ_BYTES);
});
