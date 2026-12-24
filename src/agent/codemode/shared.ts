/** Code-mode limits and message shapes shared by the runner and its worker. No I/O here. */

export const TIMEOUT_DEFAULT = 5_000;
export const TIMEOUT_MIN = 100;
export const TIMEOUT_MAX = 30_000;
export const OUTPUT_DEFAULT = 8_000;
export const OUTPUT_CEILING = 100_000;
export const CODE_MAX_CHARS = 100_000;

/** Read-only tools only. Approval-gated tools cannot be reached through the bridge. */
export const BRIDGED_TOOLS = ["read", "glob", "grep"] as const;

export type WorkerRequest =
	| { type: "call"; id: number; name: string; args: unknown }
	| { type: "done"; serialised: string }
	| { type: "error"; reason: string; line?: number; timedOut?: boolean };

export type WorkerReply = { type: "result"; id: number; value?: unknown; error?: string };

export interface RunResult {
	serialised?: string;
	reason?: string;
	line?: number;
	timedOut?: boolean;
}

/** vm errors come from another realm, so `instanceof Error` cannot be used on them. */
function field(error: unknown, key: "message" | "stack"): string | undefined {
	if (error !== null && typeof error === "object" && key in error) {
		const value = (error as Record<string, unknown>)[key];
		if (typeof value === "string") return value;
	}
	return undefined;
}

/** One line, no stack. Wrapping the program in an async IIFE keeps its line numbers intact. */
export function lineOf(error: unknown): number | undefined {
	const stack = field(error, "stack");
	if (!stack) return undefined;
	const match = /(?:execute\.js|<anonymous>):(\d+)/.exec(stack) ?? /:(\d+):\d+/.exec(stack);
	return match ? Number(match[1]) : undefined;
}

export function messageOf(error: unknown): string {
	return field(error, "message") ?? String(error);
}

/** JSON where possible, a quoted string otherwise. Runs outside the vm, on host values. */
export function serialise(value: unknown): string {
	try {
		return JSON.stringify(value) ?? "null";
	} catch {
		return JSON.stringify(String(value));
	}
}
