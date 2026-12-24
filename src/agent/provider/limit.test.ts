import { afterEach, beforeEach, expect, test } from "bun:test";
import type { LimitReport } from "../../protocol.ts";
import { streamChat } from "../provider.ts";
import { readLimit } from "./limit.ts";
import { capture, sse, WIRE } from "./testing.ts";

const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;
beforeEach(() => {
	fake = capture();
});
afterEach(() => {
	fake.restore(realFetch);
});

const HEADERS = {
	"X-RateLimit-Remaining-Requests": "120",
	"x-ratelimit-limit-requests": "200",
	"X-RATELIMIT-REMAINING-TOKENS": "40200",
	"x-ratelimit-limit-tokens": "1000000",
};

test("header names are case-insensitive and every finite number is kept", () => {
	expect(readLimit(new Headers(HEADERS))).toEqual({
		source: "headers",
		remainingRequests: 120,
		limitRequests: 200,
		remainingTokens: 40200,
		limitTokens: 1000000,
	});
	expect(readLimit(HEADERS)).toEqual({
		source: "headers",
		remainingRequests: 120,
		limitRequests: 200,
		remainingTokens: 40200,
		limitTokens: 1000000,
	});
});

test("a partial pair, a non-finite value, or no headers emit nothing, never zero", () => {
	expect(readLimit(new Headers())).toBeUndefined();
	expect(readLimit(undefined)).toBeUndefined();
	expect(readLimit({ "x-ratelimit-remaining-requests": "120" })).toBeUndefined();
	expect(readLimit({ "x-ratelimit-limit-tokens": "NaN" })).toBeUndefined();
	expect(
		readLimit({
			"x-ratelimit-remaining-requests": "Infinity",
			"x-ratelimit-limit-requests": "200",
		}),
	).toBeUndefined();
	// A zero limit is finite and is kept; the page must guard the ratio, not drop it.
	expect(readLimit({ "x-ratelimit-remaining-requests": "0", "x-ratelimit-limit-requests": "0" }))
		.toEqual({ source: "headers", remainingRequests: 0, limitRequests: 0 });
});

test("a 200 with both pairs yields one done chunk carrying the exact numbers", async () => {
	fake.install(async () => sse(['data: {"choices":[]}', "[DONE]"], { headers: HEADERS }));
	const chunks = [];
	for await (const chunk of streamChat(WIRE, [], [], new AbortController().signal)) chunks.push(chunk);
	const done = chunks.at(-1) as { type: string; limit?: LimitReport };
	expect(done.type).toBe("done");
	expect(done.limit).toEqual({
		source: "headers",
		remainingRequests: 120,
		limitRequests: 200,
		remainingTokens: 40200,
		limitTokens: 1000000,
	});
});

test("a 200 with no rate-limit headers yields no limit field on the done chunk", async () => {
	fake.install(async () => sse(['data: {"choices":[]}', "[DONE]"]));
	const chunks = [];
	for await (const chunk of streamChat(WIRE, [], [], new AbortController().signal)) chunks.push(chunk);
	const done = chunks.at(-1) as Record<string, unknown>;
	expect("limit" in done).toBe(false);
});
