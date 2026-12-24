/** execute: one JavaScript program in a terminated-on-timeout vm worker, with a read-only tool bridge. */
import { runCode } from "../codemode/run.ts";
import {
	CODE_MAX_CHARS,
	OUTPUT_DEFAULT,
	TIMEOUT_DEFAULT,
	TIMEOUT_MAX,
	TIMEOUT_MIN,
} from "../codemode/shared.ts";
import {
	answer,
	bound,
	DEFAULT_MAX_OUTPUT,
	MAX_OUTPUT_CEILING,
	refuse,
} from "./exec-support.ts";
import type { ToolRegistry } from "./registry.ts";
import {
	parseArgs,
	type ToolCall,
	type ToolContext,
	type ToolInfo,
	type ToolResult,
} from "./types.ts";

function intArg(
	args: Record<string, unknown>,
	key: string,
	fallback: number,
	min: number,
	max: number,
): number | undefined {
	const value = args[key];
	if (value === undefined) return fallback;
	if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
		return undefined;
	return Math.floor(value);
}

async function execute(
	call: ToolCall,
	ctx: ToolContext,
	registry: ToolRegistry,
): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("execute arguments must be a JSON object");
	}
	const code = args.code;
	if (typeof code !== "string" || code.trim() === "") return refuse("execute needs a code string");
	if (code.length > CODE_MAX_CHARS) {
		return refuse(`execute code exceeds ${CODE_MAX_CHARS} characters`);
	}
	const timeoutMs = intArg(args, "timeout", TIMEOUT_DEFAULT, TIMEOUT_MIN, TIMEOUT_MAX);
	if (timeoutMs === undefined) {
		return refuse(
			`execute timeout must be a number between ${TIMEOUT_MIN} and ${TIMEOUT_MAX} milliseconds`,
		);
	}
	const maxOutput = intArg(args, "maxOutput", OUTPUT_DEFAULT, 100, MAX_OUTPUT_CEILING);
	if (maxOutput === undefined) {
		return refuse(
			`execute maxOutput must be a number between 100 and ${MAX_OUTPUT_CEILING} characters`,
		);
	}
	if (ctx.signal.aborted) return refuse("execute cancelled");
	if (!ctx.worktree) return refuse("execute needs an active worktree");

	const run = await runCode({ code, timeoutMs, tools: registry, ctx });
	if (run.reason !== undefined) {
		const where = run.line === undefined ? "" : ` (line ${run.line})`;
		return answer(
			{ ok: false, reason: `${run.reason}${where}`, ...(run.timedOut ? { timedOut: true } : {}) },
			true,
		);
	}
	const trimmed = bound(run.serialised ?? "null", maxOutput);
	let result: unknown = trimmed.text;
	if (!trimmed.truncated) {
		try {
			result = JSON.parse(trimmed.text);
		} catch {
			// Already a plain string.
		}
	}
	return answer({ ok: true, result, ...(trimmed.truncated ? { truncated: trimmed.truncated } : {}) });
}

export const executeTool: ToolInfo = {
	name: "execute",
	description:
		"Run one JavaScript program in a vm worker. tools.read/glob/grep(args) are awaited; the last expression is the result. No require, process, network or timers; read-only tools only. Failures are {ok:false,reason}.",
	parameters: {
		type: "object",
		properties: {
			code: {
				type: "string",
				description: "JavaScript to run. Top-level await is allowed; last expression is returned.",
			},
			timeout: {
				type: "integer",
				minimum: TIMEOUT_MIN,
				maximum: TIMEOUT_MAX,
				description: `Wall-clock budget in milliseconds; default ${TIMEOUT_DEFAULT}.`,
			},
			maxOutput: {
				type: "integer",
				minimum: 100,
				maximum: MAX_OUTPUT_CEILING,
				description: `Maximum characters of serialised result; default ${DEFAULT_MAX_OUTPUT}.`,
			},
		},
		required: ["code"],
		additionalProperties: false,
	},
	needsApproval: true,
	target: () => "in-process vm sandbox",
	preview: (args) => (typeof args.code === "string" ? args.code : undefined),
};

export function register(registry: ToolRegistry): void {
	registry.register({
		...executeTool,
		execute: (call: ToolCall, ctx: ToolContext) => execute(call, ctx, registry),
	});
}
