/** The `jobs` tool: list, read or kill a background job. Thin wrapper over the shared command. */
import { answer, refuse } from "../tools/exec-support.ts";
import type { ToolRegistry } from "../tools/registry.ts";
import {
	parseArgs,
	type ToolCall,
	type ToolContext,
	type ToolInfo,
	type ToolResult,
} from "../tools/types.ts";
import { jobsCommand } from "./page.ts";

async function execute(call: ToolCall, _ctx: ToolContext): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("jobs arguments must be a JSON object");
	}
	const out = await jobsCommand(args);
	if (!out.ok) return refuse(out.reason);
	return answer(out);
}

export const jobsTool: ToolInfo = {
	name: "jobs",
	description:
		"List background jobs, read a job's capped output, or kill one by id. op is list/read/kill; read and kill need id; read takes maxChars (100-100000, default 8000). A non-zero exit is a finished job reported as exitCode, not a failed tool call. Refusals are {ok:false,reason}.",
	parameters: {
		type: "object",
		properties: {
			op: { type: "string", enum: ["list", "read", "kill"] },
			id: { type: "string", description: "The job id returned when it was started." },
			maxChars: {
				type: "integer",
				minimum: 100,
				maximum: 100_000,
				description: "Maximum characters of output to read; default 8000.",
			},
		},
		required: ["op"],
		additionalProperties: false,
	},
	execute,
};

export function register(registry: ToolRegistry): void {
	registry.register(jobsTool);
}
