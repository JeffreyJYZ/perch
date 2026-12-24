/** Uniform result contract: every tool answer is JSON with an `ok` flag. */
import type { ToolResult } from "../types.ts";

export function okResult(value: Record<string, unknown>): ToolResult {
	return { output: JSON.stringify({ ok: true, ...value }) };
}

/** A refusal is a tool result, never an exception that kills the turn. */
export function refuse(reason: string): ToolResult {
	return { output: JSON.stringify({ ok: false, reason }), failed: true };
}
