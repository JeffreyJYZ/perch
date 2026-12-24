/** One shell command, worktree cwd, whole-group kill on timeout, bounded combined output. */
import { jobs } from "../jobs/registry.ts";
import { startJob } from "../jobs/spawn.ts";
import { runCommand } from "./bash-run.ts";
import {
	answer,
	bound,
	DEFAULT_MAX_OUTPUT,
	MAX_OUTPUT_CEILING,
	refuse,
	worktreeDir,
} from "./exec-support.ts";
import type { ToolRegistry } from "./registry.ts";
import {
	parseArgs,
	type ToolCall,
	type ToolContext,
	type ToolInfo,
	type ToolResult,
} from "./types.ts";

export const BASH_TIMEOUT_DEFAULT = 10_000;
export const BASH_TIMEOUT_MIN = 100;
export const BASH_TIMEOUT_MAX = 60_000;

function numberArg(
	args: Record<string, unknown>,
	key: string,
	fallback: number,
	min: number,
	max: number,
): number | undefined {
	const value = args[key];
	if (value === undefined) return fallback;
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value < min ||
		value > max
	)
		return undefined;
	return Math.floor(value);
}

async function execute(call: ToolCall, ctx: ToolContext): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("bash arguments must be a JSON object");
	}
	const command = args.command;
	if (typeof command !== "string" || command.trim() === "")
		return refuse("bash needs a command string");
	const timeoutMs = numberArg(
		args,
		"timeout",
		BASH_TIMEOUT_DEFAULT,
		BASH_TIMEOUT_MIN,
		BASH_TIMEOUT_MAX,
	);
	if (timeoutMs === undefined) {
		return refuse(
			`bash timeout must be a number between ${BASH_TIMEOUT_MIN} and ${BASH_TIMEOUT_MAX} milliseconds`,
		);
	}
	const maxOutput = numberArg(
		args,
		"maxOutput",
		DEFAULT_MAX_OUTPUT,
		100,
		MAX_OUTPUT_CEILING,
	);
	if (maxOutput === undefined) {
		return refuse(
			`bash maxOutput must be a number between 100 and ${MAX_OUTPUT_CEILING} characters`,
		);
	}
	const background = args.background;
	if (background !== undefined && typeof background !== "boolean") {
		return refuse("bash background must be a boolean");
	}
	const cwd = worktreeDir(ctx.worktree);
	if (!cwd) return refuse("bash needs an existing worktree directory");
	if (ctx.signal.aborted) return refuse("bash cancelled");

	// A detached job returns now: its output goes to a file, its exit is a status on the record,
	// and the process group outlives this tool call. timeout/maxOutput do not apply to a job.
	if (background === true) {
		const started = await startJob(command, cwd, jobs);
		if (!started.ok) return refuse(started.reason);
		return answer({ ok: true, background: true, jobId: started.jobId, pid: started.pid });
	}

	const run = await runCommand(command, cwd, timeoutMs, ctx.signal);
	if (run.reason) return refuse(run.reason);

	// The shell merges stderr into stdout on one pipe, so this is production order.
	const merged =
		run.stdout + (run.stderr === "" ? "" : `\n[stderr]\n${run.stderr}`);
	const trimmed = bound(merged, maxOutput);
	const meta = {
		command,
		exitCode: run.exitCode,
		signal: run.signal,
		killedPid: run.killedPid,
		durationMs: run.durationMs,
		...(trimmed.truncated ? { truncated: trimmed.truncated } : {}),
	};
	const output = trimmed.text;
	if (run.timedOut) {
		return answer(
			{
				ok: false,
				reason: `bash timed out after ${timeoutMs}ms; killed process group ${run.killedPid} and its children`,
				output,
				...meta,
			},
			true,
		);
	}
	if (run.cancelled) {
		return answer(
			{
				ok: false,
				reason: `bash cancelled; killed process group ${run.killedPid} and its children`,
				output,
				...meta,
			},
			true,
		);
	}
	// A completed command is ok:true even for a non-zero exit; exitCode carries the status.
	return answer({ ok: true, ...meta, output });
}

export const bashTool: ToolInfo = {
	name: "bash",
	description:
		"Run one shell command with the session worktree as cwd. Returns combined stdout+stderr in order, the exit code and a timeout/output cap. background:true returns {jobId,pid} immediately for a detached job whose output goes to a file; use the jobs tool to read or kill it. Refusals are {ok:false,reason}.",
	parameters: {
		type: "object",
		properties: {
			command: {
				type: "string",
				description: "The shell command to run.",
			},
			background: {
				type: "boolean",
				description:
					"Spawn detached and return {jobId,pid} immediately; output goes to a temp file and the job outlives this call. Read it with the jobs tool.",
			},
			timeout: {
				type: "integer",
				minimum: BASH_TIMEOUT_MIN,
				maximum: BASH_TIMEOUT_MAX,
				description:
					"Milliseconds before the whole process group is killed; default 10000.",
			},
			maxOutput: {
				type: "integer",
				minimum: 100,
				maximum: MAX_OUTPUT_CEILING,
				description:
					"Maximum characters of combined output; default 8000.",
			},
		},
		required: ["command"],
		additionalProperties: false,
	},
	needsApproval: true,
	target: (args) =>
		typeof args.command === "string" ? args.command : undefined,
	preview: (args) =>
		typeof args.command === "string" ? args.command : undefined,
	execute,
};

export function register(registry: ToolRegistry): void {
	registry.register(bashTool);
}
