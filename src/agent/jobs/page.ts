/**
 * Plain-answer surface shared by the `jobs` tool and the page command. No ToolResult, no registry
 * plumbing: a refusal is always `{ ok: false, reason }` and a finished job is always `ok: true`
 * with its exitCode as data. rpc.ts can re-export this handler in one line.
 */
import { DEFAULT_MAX_OUTPUT, MAX_OUTPUT_CEILING } from "../tools/exec-support.ts";
import { type CappedRead, type JobView, jobs } from "./registry.ts";

export type JobsAnswer =
	| { ok: true; op: "list"; jobs: JobView[] }
	| ({ ok: true; op: "read"; id: string } & Omit<CappedRead, "ok">)
	| { ok: true; op: "kill"; id: string; killedPid: number }
	| { ok: false; reason: string };

function capArg(args: Record<string, unknown>): number | { reason: string } {
	const value = args.maxChars;
	if (value === undefined) return DEFAULT_MAX_OUTPUT;
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value < 100 ||
		value > MAX_OUTPUT_CEILING
	) {
		return { reason: `jobs maxChars must be a number between 100 and ${MAX_OUTPUT_CEILING} characters` };
	}
	return Math.floor(value);
}

export async function jobsCommand(args: Record<string, unknown>): Promise<JobsAnswer> {
	const op = args.op;
	if (op !== "list" && op !== "read" && op !== "kill") {
		return { ok: false, reason: 'jobs op must be "list", "read" or "kill"' };
	}
	if (op === "list") return { ok: true, op: "list", jobs: jobs.list() };

	const id = typeof args.id === "string" ? args.id : "";
	if (id.trim() === "") return { ok: false, reason: `jobs ${op} needs an id` };
	if (op === "kill") {
		const killed = jobs.kill(id);
		if (!killed.ok) return killed;
		return { ok: true, op: "kill", id, killedPid: killed.killedPid };
	}

	const cap = capArg(args);
	if (typeof cap !== "number") return { ok: false, reason: cap.reason };
	const read = await jobs.read(id, cap);
	if (!read.ok) return read;
	return {
		ok: true,
		op: "read",
		id,
		output: read.output,
		running: read.running,
		exitCode: read.exitCode,
		...(read.truncated ? { truncated: read.truncated } : {}),
	};
}
