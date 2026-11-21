/** Minimal git plumbing runner. A failed command is data, never a thrown exception. */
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

/** `extra` is merged over the inherited environment, so a scratch GIT_INDEX_FILE stays isolated. */
export async function git(
	root: string,
	args: string[],
	extra?: Record<string, string>,
): Promise<GitRun> {
	const program = gitBinary();
	if (!program) return { stdout: "", stderr: "", code: null, reason: GIT_MISSING };
	let proc: ReturnType<typeof Bun.spawn>;
	try {
		proc = Bun.spawn([program, ...args], {
			cwd: root,
			stdout: "pipe",
			stderr: "pipe",
			env: { ...process.env, ...(extra ?? {}) },
		});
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

/** First stderr line, or a fixed phrase when git said nothing. */
export function detail(run: GitRun): string {
	return run.stderr.split(/\r?\n/, 1)[0]?.trim() || "no reason given";
}
