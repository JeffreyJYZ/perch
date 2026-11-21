/** The seam Wave 2 fills with real tools. The loop only knows this interface. */
export interface ToolCall {
	id: string;
	name: string;
	/** JSON object as a string, assembled by the provider stream. */
	args: string;
}

export interface ToolContext {
	signal: AbortSignal;
	worktree: string;
	/** Present on a turn's calls; absent when a tool is driven directly by a test. */
	session?: string;
}

export interface ToolResult {
	output: string;
	failed?: boolean;
}

export interface ToolInfo {
	name: string;
	description: string;
	parameters?: unknown;
	needsApproval?: boolean;
	target?: (args: Record<string, unknown>) => string | undefined;
	preview?: (args: Record<string, unknown>) => string | undefined;
	execute?: (call: ToolCall, ctx: ToolContext) => Promise<ToolResult> | ToolResult;
}

export interface ToolExecutor {
	specs(): unknown[];
	describe(name: string): ToolInfo | undefined;
	call(call: ToolCall, ctx: ToolContext): Promise<ToolResult>;
}

/** A call with no arguments legitimately streamed none; a broken object is a failed call. */
export function parseArgs(raw: string): Record<string, unknown> {
	if (raw.trim() === "") return {};
	const value: unknown = JSON.parse(raw);
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		throw new Error("tool arguments must be a JSON object");
	}
	return value as Record<string, unknown>;
}
