/** fetch: one http(s) URL, HTML reduced to readable text, bounded output. */
import type { ToolRegistry } from "./registry.ts";
import { parseArgs, type ToolCall, type ToolContext, type ToolInfo, type ToolResult } from "./types.ts";
import { extractText } from "./web/html.ts";
import { capText, checkHttpUrl, defaultFetch, errorMessage, type FetchFn, type FetchResponse } from "./web/http.ts";
import { okResult, refuse } from "./web/result.ts";

export const FETCH_NAME = "fetch";
export const MAX_FETCH_CHARS = 20_000;

export const fetchParameters = {
	type: "object",
	properties: {
		url: { type: "string", description: "Absolute http(s) URL to fetch. No file: or other schemes." },
	},
	required: ["url"],
	additionalProperties: false,
} as const;

export function createFetchTool(fetchFn: FetchFn = defaultFetch): ToolInfo {
	return {
		name: FETCH_NAME,
		description:
			"Fetch one http(s) URL and return readable text. Scripts, styles and markup are removed, " +
			`entities decoded, whitespace collapsed. Text is capped at ${MAX_FETCH_CHARS} characters; ` +
			"a cut is named in the text and counted in the answer.",
		parameters: fetchParameters,
		target: (args) => (typeof args.url === "string" ? args.url : undefined),
		execute: (call: ToolCall, ctx: ToolContext): Promise<ToolResult> => runFetch(call, ctx, fetchFn),
	};
}

async function runFetch(call: ToolCall, ctx: ToolContext, fetchFn: FetchFn): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("fetch arguments must be a JSON object");
	}
	const checked = checkHttpUrl(args.url, "fetch");
	if (!checked.ok) return refuse(checked.reason);

	let response: FetchResponse;
	try {
		response = await fetchFn(checked.url, { signal: ctx.signal });
	} catch (error) {
		return refuse(`fetch could not fetch "${checked.url}": ${errorMessage(error)}`);
	}
	if (!response.ok) return refuse(`fetch got HTTP ${response.status} for "${checked.url}"`);

	let raw: string;
	try {
		raw = await response.text();
	} catch (error) {
		return refuse(`fetch could not read the body of "${checked.url}": ${errorMessage(error)}`);
	}
	const capped = capText(extractText(raw), MAX_FETCH_CHARS);
	return okResult({
		url: checked.url,
		text: capped.text,
		chars: capped.chars,
		kept: capped.kept,
		omitted: capped.omitted,
		truncated: capped.truncated,
	});
}

export function register(registry: ToolRegistry): void {
	registry.register(createFetchTool());
}
