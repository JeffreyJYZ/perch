/** search: query a search endpoint, return deduped title/url/snippet results. */
import { savedSearchEndpoint } from "../../store/settings.ts";
import type { ToolRegistry } from "./registry.ts";
import { parseArgs, type ToolCall, type ToolContext, type ToolInfo, type ToolResult } from "./types.ts";
import { checkHttpUrl, defaultFetch, errorMessage, type FetchFn, type FetchResponse } from "./web/http.ts";
import { okResult, refuse } from "./web/result.ts";
import {
	buildSearchUrl,
	DEFAULT_RESULTS,
	DEFAULT_SEARCH_ENDPOINT,
	MAX_RESULTS,
	parseResults,
	type SearchResult,
} from "./web/search.ts";

export const SEARCH_NAME = "search";

export const searchParameters = {
	type: "object",
	properties: {
		query: { type: "string", description: "What to look for." },
		limit: { type: "integer", minimum: 1, maximum: MAX_RESULTS, description: `Max results (default ${DEFAULT_RESULTS}).` },
		endpoint: {
			type: "string",
			description: `Search endpoint; overrides the saved setting, else ${DEFAULT_SEARCH_ENDPOINT}.`,
		},
	},
	required: ["query"],
	additionalProperties: false,
} as const;

export function createSearchTool(
	fetchFn: FetchFn = defaultFetch,
	endpointDefault: string = DEFAULT_SEARCH_ENDPOINT,
): ToolInfo {
	return {
		name: SEARCH_NAME,
		description:
			"Search the web through a search endpoint. Returns up to `limit` results with title, url " +
			"and snippet, deduplicated by URL; the answer reports how many results were cut. " +
			"The only other network tool is fetch.",
		parameters: searchParameters,
		target: (args) => (typeof args.query === "string" ? args.query : undefined),
		execute: (call: ToolCall, ctx: ToolContext): Promise<ToolResult> =>
			runSearch(call, ctx, fetchFn, endpointDefault),
	};
}

async function runSearch(
	call: ToolCall,
	ctx: ToolContext,
	fetchFn: FetchFn,
	endpointDefault: string,
): Promise<ToolResult> {
	let args: Record<string, unknown>;
	try {
		args = parseArgs(call.args);
	} catch {
		return refuse("search arguments must be a JSON object");
	}
	if (typeof args.query !== "string" || args.query.trim() === "") {
		return refuse("search needs a non-empty query");
	}
	let limit = DEFAULT_RESULTS;
	if (args.limit !== undefined) {
		if (typeof args.limit !== "number" || !Number.isInteger(args.limit) || args.limit < 1 || args.limit > MAX_RESULTS) {
			return refuse(`search limit must be an integer between 1 and ${MAX_RESULTS}`);
		}
		limit = args.limit;
	}
	// Per call, never at registration: an explicit argument wins, then the saved setting,
	// then the built-in default. An empty saved value is not a value.
	const explicit = args.endpoint;
	const saved = explicit === undefined ? savedSearchEndpoint() : "";
	const chosen = explicit !== undefined ? explicit : saved || endpointDefault;
	const checked = checkHttpUrl(chosen, "search");
	if (!checked.ok) return refuse(checked.reason);

	const url = buildSearchUrl(checked.url, args.query.trim());
	let response: FetchResponse;
	try {
		response = await fetchFn(url, { signal: ctx.signal });
	} catch (error) {
		return refuse(`search could not fetch "${url}": ${errorMessage(error)}`);
	}
	if (!response.ok) return refuse(`search got HTTP ${response.status} for "${url}"`);

	let json: unknown;
	try {
		json = await response.json();
	} catch (error) {
		return refuse(`search could not read the endpoint response: ${errorMessage(error)}`);
	}
	const all = parseResults(json, checked.url);
	const kept: SearchResult[] = all.slice(0, limit);
	return okResult({
		query: args.query.trim(),
		url,
		results: kept,
		count: kept.length,
		total: all.length,
		omitted: all.length - kept.length,
	});
}

export function register(registry: ToolRegistry): void {
	registry.register(createSearchTool());
}
