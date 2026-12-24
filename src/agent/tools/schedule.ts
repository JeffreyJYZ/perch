/** The `schedule` tool: one entry per call. The scheduler owns the clock and the caps. */
import { scheduleCommand } from "../schedule/page.ts";
import { answer, refuse } from "./exec-support.ts";
import type { ToolRegistry } from "./registry.ts";
import {
	parseArgs,
	type ToolCall,
	type ToolInfo,
	type ToolResult,
} from "./types.ts";

async function execute(call: ToolCall): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("schedule arguments must be a JSON object");
	}
	const out = scheduleCommand({ ...args, op: "add" });
	if (!out.ok) return refuse(out.reason);
	return answer({
		ok: true,
		id: "id" in out ? out.id : "entry" in out ? out.entry.id : "",
		dueAt: "entry" in out ? out.entry.dueAt : 0,
	});
}

export const scheduleTool: ToolInfo = {
	name: "schedule",
	description:
		"Run a prompt later in a session. when is +30m, +2h, +1d or an ISO timestamp; prompt is the text; session is optional. One entry per call, 20 per session, at most 30 days out. Returns {ok,id,dueAt} or {ok:false,reason}.",
	parameters: {
		type: "object",
		properties: {
			when: { type: "string", description: "+30m, +2h, +1d or an ISO timestamp." },
			prompt: { type: "string", description: "The prompt to run when the entry is due." },
			session: { type: "string", description: "Session id; defaults to the current session." },
		},
		required: ["when", "prompt"],
		additionalProperties: false,
	},
	execute,
};

export function register(registry: ToolRegistry): void {
	registry.register(scheduleTool);
}
