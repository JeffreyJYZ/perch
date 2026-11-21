import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configure, resetDataDir, resetKeychain, type KeychainDriver } from "../../store/index.ts";
import { save } from "../../store/settings.ts";
import { createSearchTool, SEARCH_NAME, searchParameters } from "./search.ts";
import type { FetchFn, FetchResponse } from "./web/http.ts";
import { DEFAULT_RESULTS, DEFAULT_SEARCH_ENDPOINT, MAX_RESULTS } from "./web/search.ts";

const ENDPOINT = "https://search.test/api";
const SAVED = "https://saved.test/api";
let dir: string;
const fake: KeychainDriver = {
	get: () => ({ found: false }),
	set: () => {},
	delete: () => {},
};
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-search-tool-"));
	configure({ dataDir: dir, keychain: fake, note: () => {} });
});
afterEach(() => {
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function replyJson(value: unknown, status = 200): FetchResponse {
	return {
		ok: status >= 200 && status < 300,
		status,
		text: async () => JSON.stringify(value),
		json: async () => value,
	};
}

const ctx = () => ({ signal: new AbortController().signal, worktree: "/tmp/perch-search-test" });
const call = (args: unknown) => ({ id: "1", name: SEARCH_NAME, args: JSON.stringify(args) });

test("search exposes its schema, target and default endpoint", async () => {
	const tool = createSearchTool(async () => replyJson({}));
	expect(tool.name).toBe(SEARCH_NAME);
	expect(tool.parameters).toBe(searchParameters);
	expect(tool.target?.({ query: "cats" })).toBe("cats");
	const seen: string[] = [];
	const withFake = createSearchTool(async (url) => { seen.push(url); return replyJson({ results: [] }); });
	await withFake.execute!(call({ query: "cats" }), ctx());
	expect(seen[0]).toContain(DEFAULT_SEARCH_ENDPOINT);
});

test("search returns title/url/snippet, dedups and resolves relative URLs", async () => {
	const tool = createSearchTool(async (url) => {
		expect(url).toBe(`${ENDPOINT}?q=cats&format=json&no_html=1`);
		return replyJson({
			results: [
				{ title: "One", url: "https://a.test/x", snippet: "first" },
				{ title: "Dup", url: "https://a.test/x#frag", snippet: "again" },
				{ title: "Two", url: "/relative", description: "second" },
			],
		});
	});
	const answer = JSON.parse((await tool.execute!(call({ query: "cats", endpoint: ENDPOINT }), ctx())).output);
	expect(answer.ok).toBe(true);
	expect(answer.results).toEqual([
		{ title: "One", url: "https://a.test/x", snippet: "first" },
		{ title: "Two", url: "https://search.test/relative", snippet: "second" },
	]);
	expect(answer.count).toBe(2);
	expect(answer.total).toBe(2);
	expect(answer.omitted).toBe(0);
});

test("search caps results and reports the cut", async () => {
	const results = Array.from({ length: 5 }, (_, i) => ({ title: `T${i}`, url: `https://e.test/${i}`, snippet: "" }));
	const tool = createSearchTool(async () => replyJson({ results }));
	const answer = JSON.parse((await tool.execute!(call({ query: "q", endpoint: ENDPOINT, limit: 2 }), ctx())).output);
	expect(answer.count).toBe(2);
	expect(answer.total).toBe(5);
	expect(answer.omitted).toBe(3);
	expect(answer.results.map((r: { title: string }) => r.title)).toEqual(["T0", "T1"]);
});

test("search parses DuckDuckGo instant answers", async () => {
	const tool = createSearchTool(async () =>
		replyJson({
			Heading: "Paris",
			AbstractText: "Paris is a city",
			AbstractURL: "https://en.wikipedia.org/wiki/Paris",
			RelatedTopics: [
				{ Text: "City guide - everything about it", FirstURL: "https://guide.test/" },
				{ Topics: [{ Text: "Nested - result", FirstURL: "https://nested.test/" }] },
			],
		}),
	);
	const answer = JSON.parse((await tool.execute!(call({ query: "paris", endpoint: ENDPOINT }), ctx())).output);
	expect(answer.results).toEqual([
		{ title: "Paris", url: "https://en.wikipedia.org/wiki/Paris", snippet: "Paris is a city" },
		{ title: "City guide", url: "https://guide.test/", snippet: "everything about it" },
		{ title: "Nested", url: "https://nested.test/", snippet: "result" },
	]);
});

test("search refuses bad queries, limits and endpoints", async () => {
	const cases: Array<[unknown, string]> = [
		[{ query: "" }, "search needs a non-empty query"],
		[{ query: 42 }, "search needs a non-empty query"],
		[{ query: "q", limit: 0 }, `search limit must be an integer between 1 and ${MAX_RESULTS}`],
		[{ query: "q", limit: 1.5 }, `search limit must be an integer between 1 and ${MAX_RESULTS}`],
		[{ query: "q", limit: MAX_RESULTS + 1 }, `search limit must be an integer between 1 and ${MAX_RESULTS}`],
		[{ query: "q", endpoint: "file:///etc/passwd" }, 'search refuses non-http(s) URL "file:///etc/passwd"'],
	];
	for (const [args, reason] of cases) {
		let called = false;
		const tool = createSearchTool(async () => { called = true; return replyJson({}); });
		const result = await tool.execute!(call(args), ctx());
		expect(JSON.parse(result.output)).toEqual({ ok: false, reason });
		expect(result.failed).toBe(true);
		expect(called).toBe(false);
	}
});

test("search refuses transport, HTTP and JSON failures", async () => {
	const offline = createSearchTool(async () => { throw new Error("down"); });
	expect(JSON.parse((await offline.execute!(call({ query: "q", endpoint: ENDPOINT }), ctx())).output)).toEqual({
		ok: false,
		reason: `search could not fetch "${ENDPOINT}?q=q&format=json&no_html=1": down`,
	});
	const http = createSearchTool(async () => replyJson({}, 503));
	expect(JSON.parse((await http.execute!(call({ query: "q", endpoint: ENDPOINT }), ctx())).output)).toEqual({
		ok: false,
		reason: `search got HTTP 503 for "${ENDPOINT}?q=q&format=json&no_html=1"`,
	});
	const badJson: FetchFn = async () => ({
		ok: true,
		status: 200,
		text: async () => "",
		json: async () => { throw new Error("bad json"); },
	});
	const broken = createSearchTool(badJson);
	expect(JSON.parse((await broken.execute!(call({ query: "q", endpoint: ENDPOINT }), ctx())).output)).toEqual({
		ok: false,
		reason: "search could not read the endpoint response: bad json",
	});
});

test("search malformed arguments and default limit", async () => {
	const tool = createSearchTool(async () => replyJson({ results: [] }));
	const bad = await tool.execute!({ id: "1", name: SEARCH_NAME, args: "nope" }, ctx());
	expect(JSON.parse(bad.output)).toEqual({ ok: false, reason: "search arguments must be a JSON object" });
	const seen: string[] = [];
	const counted = createSearchTool(async (url) => {
		seen.push(url);
		return replyJson({ results: Array.from({ length: 12 }, (_, i) => ({ title: `T${i}`, url: `https://x.test/${i}` })) });
	});
	const answer = JSON.parse((await counted.execute!(call({ query: "q", endpoint: ENDPOINT }), ctx())).output);
	expect(answer.count).toBe(DEFAULT_RESULTS);
	expect(answer.omitted).toBe(12 - DEFAULT_RESULTS);
	expect(seen).toHaveLength(1);
});

test("the saved searchEndpoint is used when the argument is absent", async () => {
	save({ searchEndpoint: SAVED });
	const seen: string[] = [];
	const tool = createSearchTool(async (url) => {
		seen.push(url);
		return replyJson({ results: [] });
	});
	await tool.execute!(call({ query: "cats" }), ctx());
	expect(seen[0]).toContain(SAVED);
});

test("an explicit endpoint wins over the saved setting", async () => {
	save({ searchEndpoint: SAVED });
	const seen: string[] = [];
	const tool = createSearchTool(async (url) => {
		seen.push(url);
		return replyJson({ results: [] });
	});
	await tool.execute!(call({ query: "cats", endpoint: ENDPOINT }), ctx());
	expect(seen[0]).toContain(ENDPOINT);
	expect(seen[0]).not.toContain("saved.test");
});

test("clearing the saved endpoint falls back to the built-in default", async () => {
	save({ searchEndpoint: SAVED });
	save({ searchEndpoint: "" });
	const seen: string[] = [];
	const tool = createSearchTool(async (url) => {
		seen.push(url);
		return replyJson({ results: [] });
	});
	await tool.execute!(call({ query: "cats" }), ctx());
	expect(seen[0]).toContain(DEFAULT_SEARCH_ENDPOINT);
});
