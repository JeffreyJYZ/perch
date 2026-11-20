import { expect, test } from "bun:test";
import { createFetchTool, FETCH_NAME, fetchParameters, MAX_FETCH_CHARS } from "./fetch.ts";
import type { FetchFn, FetchResponse } from "./web/http.ts";

function reply(body: string, status = 200): FetchResponse {
	return { ok: status >= 200 && status < 300, status, text: async () => body, json: async () => ({}) };
}

function fake(fn: FetchFn): FetchFn {
	return fn;
}

const ctx = () => ({ signal: new AbortController().signal, worktree: "/tmp/perch-fetch-test" });
const call = (args: unknown) => ({ id: "1", name: FETCH_NAME, args: JSON.stringify(args) });

test("fetch exposes its schema and URL target", () => {
	const tool = createFetchTool(fake(async () => reply("hi")));
	expect(tool.name).toBe(FETCH_NAME);
	expect(tool.parameters).toBe(fetchParameters);
	expect(tool.target?.({ url: "https://example.com/a" })).toBe("https://example.com/a");
});

test("fetch extracts text, drops scripts and styles, decodes entities", async () => {
	const seen: string[] = [];
	const tool = createFetchTool(
		fake(async (url) => {
			seen.push(url);
			return reply(
				"<html><head><style>x{color:red}</style><title>T</title></head>" +
					"<body><p>Hello &amp; <b>world</b></p><script>alert(1)</script><!-- gone --></body></html>",
			);
		}),
	);
	const result = await tool.execute!(call({ url: "https://example.com/page" }), ctx());
	const answer = JSON.parse(result.output);
	expect(result.failed).toBeUndefined();
	expect(answer.ok).toBe(true);
	expect(answer.url).toBe("https://example.com/page");
	expect(answer.text).toContain("Hello & world");
	expect(answer.text).not.toContain("alert(1)");
	expect(answer.text).not.toContain("color:red");
	expect(answer.truncated).toBe(false);
	expect(answer.omitted).toBe(0);
	expect(seen).toEqual(["https://example.com/page"]);
});

test("fetch caps text and names the cut with its size", async () => {
	const long = "a".repeat(MAX_FETCH_CHARS + 1234);
	const tool = createFetchTool(fake(async () => reply(`<p>${long}</p>`)));
	const answer = JSON.parse((await tool.execute!(call({ url: "https://example.com/big" }), ctx())).output);
	expect(answer.truncated).toBe(true);
	expect(answer.kept).toBe(MAX_FETCH_CHARS);
	expect(answer.omitted).toBe(1234);
	expect(answer.chars).toBe(MAX_FETCH_CHARS + 1234);
	expect(answer.text).toContain(`[truncated 1234 characters of ${MAX_FETCH_CHARS + 1234}]`);
});

test("fetch refuses bad URLs without calling the network", async () => {
	const cases: Array<[unknown, string]> = [
		[undefined, "fetch needs a non-empty URL"],
		["", "fetch needs a non-empty URL"],
		["not a url", 'fetch could not parse URL "not a url"'],
		["file:///etc/passwd", 'fetch refuses non-http(s) URL "file:///etc/passwd"'],
	];
	for (const [url, reason] of cases) {
		let called = false;
		const tool = createFetchTool(fake(async () => { called = true; return reply("x"); }));
		const result = await tool.execute!(call({ url }), ctx());
		expect(JSON.parse(result.output)).toEqual({ ok: false, reason });
		expect(result.failed).toBe(true);
		expect(called).toBe(false);
	}
});

test("fetch refuses HTTP errors, body failures and network failures", async () => {
	const notFound = createFetchTool(fake(async () => reply("nope", 404)));
	expect(JSON.parse((await notFound.execute!(call({ url: "https://e.com" }), ctx())).output)).toEqual({
		ok: false,
		reason: 'fetch got HTTP 404 for "https://e.com/"',
	});
	const broken = createFetchTool(fake(async () => ({ ...reply(""), text: async () => { throw new Error("body gone"); } })));
	expect(JSON.parse((await broken.execute!(call({ url: "https://e.com" }), ctx())).output)).toEqual({
		ok: false,
		reason: 'fetch could not read the body of "https://e.com/": body gone',
	});
	const offline = createFetchTool(fake(async () => { throw new Error("offline"); }));
	expect(JSON.parse((await offline.execute!(call({ url: "https://e.com" }), ctx())).output)).toEqual({
		ok: false,
		reason: 'fetch could not fetch "https://e.com/": offline',
	});
});

test("fetch refuses malformed arguments", async () => {
	const tool = createFetchTool(fake(async () => reply("x")));
	const result = await tool.execute!({ id: "1", name: FETCH_NAME, args: "[" }, ctx());
	expect(JSON.parse(result.output)).toEqual({ ok: false, reason: "fetch arguments must be a JSON object" });
});
