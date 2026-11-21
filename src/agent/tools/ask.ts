/**
 * ask: park the turn until a person answers the question dock. Read-only, so no approval card.
 * Two to four options, each at most 80 characters; a free answer arrives when options are absent.
 */
import { CANCELLED, currentQuestions, type QuestionHub } from "../question.ts";
import type { ToolRegistry } from "./registry.ts";
import { parseArgs, type ToolCall, type ToolContext, type ToolInfo, type ToolResult } from "./types.ts";

export const ASK_NAME = "ask";
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;
export const MAX_OPTION_CHARS = 80;

const fail = (output: string): ToolResult => ({ output, failed: true });

function optionsOf(value: unknown): string[] | string {
	if (value === undefined) return [];
	if (!Array.isArray(value)) return "ask options must be an array";
	const options: string[] = [];
	for (let index = 0; index < value.length; index++) {
		const raw = value[index];
		if (typeof raw !== "string") return `ask option ${index + 1} must be a string`;
		const option = raw.trim();
		if (!option) return `ask option ${index + 1} must not be empty`;
		if (option.length > MAX_OPTION_CHARS) {
			return `ask option ${index + 1} exceeds ${MAX_OPTION_CHARS} characters`;
		}
		options.push(option);
	}
	if (options.length > 0 && (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS)) {
		return `ask needs ${MIN_OPTIONS} to ${MAX_OPTIONS} options`;
	}
	return options;
}

/** Abort cancels the same pending question a turn cancel would; no answer is left dangling. */
function waitForAnswer(
	hub: QuestionHub,
	session: string,
	text: string,
	options: string[],
	signal: AbortSignal,
): Promise<string> {
	return new Promise<string>((resolve, reject) => {
		const onAbort = (): void => hub.cancel(session, CANCELLED);
		signal.addEventListener("abort", onAbort, { once: true });
		hub.ask(session, { text, options }).then(
			(value) => {
				signal.removeEventListener("abort", onAbort);
				resolve(value);
			},
			(error: unknown) => {
				signal.removeEventListener("abort", onAbort);
				reject(error);
			},
		);
	});
}

async function runAsk(call: ToolCall, ctx: ToolContext): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return fail("ask arguments must be a JSON object");
	}
	const text = typeof args.text === "string" ? args.text.trim() : "";
	if (!text) return fail("ask needs a question text");
	const options = optionsOf(args.options);
	if (typeof options === "string") return fail(options);
	const hub = currentQuestions();
	if (!hub) return fail("ask has no question hub");
	const session = ctx.session ?? "";
	if (ctx.signal.aborted) return fail(CANCELLED);
	try {
		return { output: await waitForAnswer(hub, session, text, options, ctx.signal) };
	} catch (error) {
		return fail(error instanceof Error ? error.message : String(error));
	}
}

export function createAskTool(): ToolInfo {
	return {
		name: ASK_NAME,
		description:
			"Ask the person a question and return their answer. Pass text and 2 to 4 short options, " +
			"or omit options for a free answer. Use it when the choice is theirs to make.",
		parameters: {
			type: "object",
			properties: {
				text: { type: "string", description: "The question to show." },
				options: {
					type: "array",
					description: `${MIN_OPTIONS} to ${MAX_OPTIONS} choices, each at most ${MAX_OPTION_CHARS} characters.`,
					items: { type: "string" },
				},
			},
			required: ["text"],
			additionalProperties: false,
		} as const,
		execute: runAsk,
	};
}

export function register(registry: ToolRegistry): void {
	registry.register(createAskTool());
}
