/** Search endpoint client: builds the query, parses results, dedups and caps. */

export interface SearchResult {
	title: string;
	url: string;
	snippet: string;
}

/** No settings field exists for this, so the default is a constant; factories may override it. */
export const DEFAULT_SEARCH_ENDPOINT = "https://api.duckduckgo.com/";
export const MAX_RESULTS = 20;
export const DEFAULT_RESULTS = 8;

export function buildSearchUrl(endpoint: string, query: string): string {
	const url = new URL(endpoint);
	url.searchParams.set("q", query);
	url.searchParams.set("format", "json");
	url.searchParams.set("no_html", "1");
	return url.toString();
}

function isObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function normalize(url: string): string {
	return url.toLowerCase().replace(/#.*$/, "").replace(/\/+$/, "");
}

/** Resolve relative URLs against the endpoint; ignore results with no usable URL. */
function result(raw: Record<string, unknown>, endpoint: string): SearchResult | null {
	const href = text(raw.url) || text(raw.FirstURL) || text(raw.firstUrl);
	if (!href) return null;
	let absolute: string;
	try {
		absolute = new URL(href, endpoint).toString();
	} catch {
		return null;
	}
	const label = text(raw.title) || text(raw.Text) || text(raw.Heading) || absolute;
	const split = label.indexOf(" - ");
	const title = split > 0 ? label.slice(0, split).trim() : label;
	const inline = split > 0 ? label.slice(split + 3).trim() : "";
	return {
		title,
		url: absolute,
		snippet: text(raw.snippet) || text(raw.description) || inline,
	};
}

/** Accepts a generic `{results:[...]}` contract and DuckDuckGo's instant-answer shape. */
export function parseResults(json: unknown, endpoint: string): SearchResult[] {
	if (!isObject(json)) return [];
	const found: SearchResult[] = [];
	const generic = Array.isArray(json.results) ? json.results : [];
	for (const item of generic) {
		if (!isObject(item)) continue;
		const one = result(item, endpoint);
		if (one) found.push(one);
	}
	const abstract = text(json.AbstractText);
	if (abstract && text(json.AbstractURL)) {
		found.unshift({ title: text(json.Heading) || abstract, url: text(json.AbstractURL), snippet: abstract });
	}
	const walk = (topics: unknown): void => {
		if (!Array.isArray(topics)) return;
		for (const topic of topics) {
			if (!isObject(topic)) continue;
			const one = result(topic, endpoint);
			if (one) found.push(one);
			walk(topic.Topics);
		}
	};
	walk(json.RelatedTopics);
	const seen = new Set<string>();
	return found.filter((item) => {
		const key = normalize(item.url);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
