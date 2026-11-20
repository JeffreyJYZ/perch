/**
 * Worktree diffs over `git diff`. Every path is confined to the session worktree by the same
 * helper the tools use; a path outside it is refused in words, never resolved on disk.
 */
import { existsSync } from "node:fs";
import { relative, sep } from "node:path";
import { bound, message } from "../tools/exec-support.ts";
import { inside, type Refused } from "../tools/fs-shared.ts";

export const MAX_DIFF_CHARS = 20_000;

const DEV_NULL = process.platform === "win32" ? "NUL" : "/dev/null";

export interface DiffFile {
	/** Worktree-relative path with "/" separators. */
	path: string;
	/** Unified diff text; "" when git reports no changes. */
	diff: string;
}
export type DiffAnswer =
	| { ok: true; files: DiffFile[]; truncated?: boolean }
	| { ok: false; reason: string };

interface Located {
	ok: true;
	/** Worktree-relative, "/" separated. */
	path: string;
	/** Absolute, symlink-resolved worktree root. */
	root: string;
	/** Absolute target, for existence checks. */
	abs: string;
}

function locate(worktree: string, raw: string): Located | Refused {
	const found = inside(worktree, raw);
	if (!found.ok) return found;
	const path = relative(found.root, found.path).split(sep).join("/");
	if (path === "") {
		return { ok: false, reason: `refusing path "${raw}": path must name a file inside the worktree` };
	}
	return { ok: true, path, root: found.root, abs: found.path };
}

/** The normalized path a written-file item names, or the refusal that keeps it inside the worktree. */
export function diffPath(
	worktree: string,
	raw: string,
): { ok: true; path: string } | Refused {
	const found = locate(worktree, raw);
	return found.ok ? { ok: true, path: found.path } : found;
}

async function read(stream: unknown): Promise<string> {
	if (!(stream instanceof ReadableStream)) return "";
	const reader = (stream as ReadableStream<Uint8Array>).getReader();
	const decoder = new TextDecoder();
	let text = "";
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) text += decoder.decode(value, { stream: true });
	}
	return text + decoder.decode();
}

interface GitRun {
	stdout: string;
	stderr: string;
	code: number | null;
	reason?: string;
}

async function git(root: string, args: string[]): Promise<GitRun> {
	let proc: ReturnType<typeof Bun.spawn>;
	try {
		proc = Bun.spawn(["git", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
	} catch (error) {
		return { stdout: "", stderr: "", code: null, reason: `git could not start: ${message(error)}` };
	}
	try {
		const [stdout, stderr] = await Promise.all([read(proc.stdout), read(proc.stderr)]);
		await proc.exited;
		return { stdout, stderr, code: proc.exitCode };
	} catch (error) {
		return { stdout: "", stderr: "", code: null, reason: `git output failed: ${message(error)}` };
	}
}

function failed(path: string, run: GitRun): DiffAnswer {
	const detail = run.stderr.split(/\r?\n/, 1)[0]?.trim();
	return { ok: false, reason: `git diff refused "${path}": ${detail || "no reason given"}` };
}

function answer(path: string, diff: string): DiffAnswer {
	const cut = bound(diff, MAX_DIFF_CHARS);
	return {
		ok: true,
		files: [{ path, diff: cut.text }],
		...(cut.truncated ? { truncated: true } : {}),
	};
}

/** One file's diff: tracked edits, staged edits, then a new-file diff for untracked writes. */
export async function fileDiff(worktree: string, raw: string): Promise<DiffAnswer> {
	const loc = locate(worktree, raw);
	if (!loc.ok) return loc;
	const plain = await git(loc.root, ["diff", "--no-color", "--", loc.path]);
	if (plain.reason) return { ok: false, reason: plain.reason };
	if (plain.code !== 0) return failed(loc.path, plain);
	let diff = plain.stdout;
	if (diff === "") {
		const staged = await git(loc.root, ["diff", "--cached", "--no-color", "--", loc.path]);
		if (staged.reason) return { ok: false, reason: staged.reason };
		if (staged.code !== 0) return failed(loc.path, staged);
		diff = staged.stdout;
	}
	if (diff === "" && existsSync(loc.abs)) {
		const added = await git(loc.root, [
			"diff",
			"--no-index",
			"--no-color",
			"--",
			DEV_NULL,
			loc.path,
		]);
		if (added.reason) return { ok: false, reason: added.reason };
		// --no-index exits 1 when the two inputs differ, which is the expected new-file diff.
		if (added.code !== 0 && added.code !== 1) return failed(loc.path, added);
		diff = added.stdout;
	}
	return answer(loc.path, diff);
}

/** Merge per-file answers into the single shape the page renders. */
export function mergeDiffs(results: DiffAnswer[]): DiffAnswer {
	const files: DiffFile[] = [];
	let truncated = false;
	for (const result of results) {
		if (!result.ok) return result;
		files.push(...result.files);
		if (result.truncated) truncated = true;
	}
	return { ok: true, files, ...(truncated ? { truncated: true } : {}) };
}

/** Every tracked file git reports changed, with a confined diff for each. */
export async function worktreeDiff(worktree: string): Promise<DiffAnswer> {
	const root = inside(worktree, ".");
	if (!root.ok) return root;
	const run = await git(root.root, ["diff", "--name-only", "-z", "--no-color"]);
	if (run.reason) return { ok: false, reason: run.reason };
	if (run.code !== 0) return failed(".", run);
	const paths = run.stdout.split("\0").filter((path) => path.length > 0);
	return mergeDiffs(await Promise.all(paths.map(async (path) => await fileDiff(worktree, path))));
}
