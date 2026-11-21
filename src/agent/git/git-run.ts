/** Minimal git plumbing runner. A failed command is data, never a thrown exception. */
import { statSync } from "node:fs";
import { message } from "../tools/exec-support.ts";
import { GIT_MISSING, gitBinary } from "./git-binary.ts";

export interface GitRun {
	stdout: string;
	stderr: string;
	code: number | null;
	reason?: string;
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

/** The sentence a caller shows when the session's worktree is gone. */
export function worktreeMissing(dir: string): string {
	return `worktree missing: ${dir}`;
}

/** A cwd git can start in. A restored session can outlive its worktree. */
function usable(dir: string): boolean {
	try {
		return statSync(dir).isDirectory();
	} catch {
		return false;
	}
}

/** `extra` is merged over the inherited environment, so a scratch GIT_INDEX_FILE stays isolated. */
export async function git(
	root: string,
	args: string[],
	extra?: Record<string, string>,
): Promise<GitRun> {
	const program = gitBinary();
	if (!program) return { stdout: "", stderr: "", code: null, reason: GIT_MISSING };
	// A missing cwd makes the spawn itself fail with ENOENT naming git, which reads as a broken
	// install. Name the folder a person can move or recreate before any process is asked for.
	if (!usable(root)) return { stdout: "", stderr: "", code: null, reason: worktreeMissing(root) };
	let proc: ReturnType<typeof Bun.spawn>;
	try {
		proc = Bun.spawn([program, ...args], {
			cwd: root,
			stdout: "pipe",
			stderr: "pipe",
			env: { ...process.env, ...(extra ?? {}) },
		});
	} catch (error) {
		// The worktree can vanish between the check and the spawn, so re-check before blaming git.
		if (!usable(root)) {
			return { stdout: "", stderr: "", code: null, reason: worktreeMissing(root) };
		}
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

/** First stderr line, or a fixed phrase when git said nothing. */
export function detail(run: GitRun): string {
	return run.stderr.split(/\r?\n/, 1)[0]?.trim() || "no reason given";
}
