/** Process launch, whole-group kill and stream capture for the bash tool. */
import { spawn } from "bun";
import { savedShellPath } from "../../store/settings-shell.ts";
import { message } from "./exec-support.ts";

export interface ProcessRun {
	stdout: string;
	stderr: string;
	exitCode: number | null;
	signal: string | number | null;
	killedPid: number;
	durationMs: number;
	timedOut: boolean;
	cancelled: boolean;
	/** Set only when the process could not be started or its streams could not be read. */
	reason?: string;
}

function blank(reason: string): ProcessRun {
	return {
		stdout: "",
		stderr: "",
		exitCode: null,
		signal: null,
		killedPid: 0,
		durationMs: 0,
		timedOut: false,
		cancelled: false,
		reason,
	};
}

function pipeOf(value: unknown): ReadableStream<Uint8Array> | undefined {
	return value instanceof ReadableStream
		? (value as ReadableStream<Uint8Array>)
		: undefined;
}

async function streamText(stream: ReadableStream<Uint8Array>): Promise<string> {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let text = "";
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (value) text += decoder.decode(value, { stream: true });
	}
	return text + decoder.decode();
}

/** Build the launch argv. On Unix the chosen shell runs the whole command under braces. */
export function commandArgv(command: string, shellPath: string, win = process.platform === "win32"): string[] {
	return win
		? ["cmd.exe", "/d", "/s", "/c", command]
		: [shellPath, "-c", `{\n${command}\n} 2>&1`];
}

/**
 * `detached` gives the shell its own process group; every kill targets `-pid`, so a child the
 * shell spawned dies with it. SIGKILL follows SIGTERM after half a second, with a hard deadline
 * for descendants that keep a pipe open after the shell exits.
 */
export async function runCommand(
	command: string,
	cwd: string,
	timeoutMs: number,
	abort: AbortSignal,
): Promise<ProcessRun> {
	const win = process.platform === "win32";
	// Braces put the redirect around the whole command: one pipe, true output order.
	const argv = commandArgv(command, savedShellPath(), win);
	let proc: ReturnType<typeof spawn>;
	try {
		proc = spawn(argv, {
			cwd,
			stdout: "pipe",
			stderr: "pipe",
			detached: true,
		});
	} catch (error) {
		return blank(`bash could not start: ${message(error)}`);
	}

	const pid = proc.pid;
	let timedOut = false;
	let cancelled = false;
	let termTimer: ReturnType<typeof setTimeout> | undefined;
	const kill = (signal: "SIGTERM" | "SIGKILL"): void => {
		try {
			if (win) proc.kill();
			else process.kill(-pid, signal);
		} catch {
			// group already gone
		}
	};
	const stop = (why: "timeout" | "cancel"): void => {
		if (why === "timeout") timedOut = true;
		else cancelled = true;
		kill("SIGTERM");
		termTimer = setTimeout(() => kill("SIGKILL"), 500);
		termTimer.unref?.();
	};
	const timer = setTimeout(() => stop("timeout"), timeoutMs);
	const hardTimer = setTimeout(() => kill("SIGKILL"), timeoutMs + 1500);
	timer.unref?.();
	hardTimer.unref?.();
	const onAbort = (): void => stop("cancel");
	abort.addEventListener("abort", onAbort, { once: true });

	const out = pipeOf(proc.stdout);
	const err = pipeOf(proc.stderr);
	if (!out || !err) {
		kill("SIGKILL");
		clearTimeout(timer);
		clearTimeout(hardTimer);
		abort.removeEventListener("abort", onAbort);
		const failure = blank("bash could not open its output streams");
		failure.killedPid = pid;
		return failure;
	}

	let stdout = "";
	let stderr = "";
	const started = Date.now();
	try {
		[stdout, stderr] = await Promise.all([
			streamText(out),
			streamText(err),
		]);
		await proc.exited;
	} catch (error) {
		kill("SIGKILL");
		return {
			...blank(`bash stream failed: ${message(error)}`),
			stdout,
			stderr,
			killedPid: pid,
			durationMs: Date.now() - started,
		};
	} finally {
		clearTimeout(timer);
		clearTimeout(hardTimer);
		if (termTimer) clearTimeout(termTimer);
		abort.removeEventListener("abort", onAbort);
	}
	return {
		stdout,
		stderr,
		exitCode: proc.exitCode,
		signal: proc.signalCode,
		killedPid: pid,
		durationMs: Date.now() - started,
		timedOut,
		cancelled,
	};
}
