// The reasoning field is conditional twice over: a variant must be chosen and the host
// must be OpenRouter. With no variant the body is byte-identical to the pre-variant shape,
// which is the guarantee every existing provider test still relies on.

import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { streamChat, type Wire } from "./provider";
import { capture, sse } from "./provider/testing";

const DONE = "[DONE]";
const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;

const MESSAGES = [{ role: "user", content: "hi" }];
const OPENROUTER: Wire = { baseUrl: "https://openrouter.ai/api/v1", apiKey: "SECRET-KEY", model: "m1" };

beforeEach(() => {
	fake = capture();
});
afterEach(() => {
	fake.restore(realFetch);
});

async function bodyOf(wire: Wire): Promise<Record<string, unknown>> {
	fake.install(async () => sse([DONE]));
	for await (const chunk of streamChat(wire, MESSAGES, [], new AbortController().signal)) void chunk;
	return JSON.parse(String(fake.calls[0]!.init?.body)) as Record<string, unknown>;
}

describe("reasoning effort", () => {
	it("leaves the OpenRouter body byte-identical when no variant is set", async () => {
		fake.install(async () => sse([DONE]));
		for await (const chunk of streamChat(OPENROUTER, MESSAGES, [], new AbortController().signal)) void chunk;
		const today = JSON.stringify({
			model: "m1",
			messages: MESSAGES,
			stream: true,
			stream_options: { include_usage: true },
		});
		expect(String(fake.calls[0]!.init?.body)).toBe(today);
	});

	it("carries reasoning.effort on an OpenRouter host when a variant is set", async () => {
		const body = await bodyOf({ ...OPENROUTER, variant: "high" });
		expect(body.reasoning).toEqual({ effort: "high" });
	});

	it("never adds reasoning for another host, so a strict provider cannot 400", async () => {
		const body = await bodyOf({ baseUrl: "https://api.test/v1", apiKey: "K", model: "m1", variant: "high" });
		expect("reasoning" in body).toBe(false);
	});

	it("treats a lookalike host as not OpenRouter", async () => {
		const body = await bodyOf({
			baseUrl: "https://openrouter.ai.evil.test/v1",
			apiKey: "K",
			model: "m1",
			variant: "low",
		});
		expect("reasoning" in body).toBe(false);
	});

	it("accepts an openrouter.ai subdomain", async () => {
		const body = await bodyOf({ baseUrl: "https://api.openrouter.ai/v1", apiKey: "K", model: "m1", variant: "medium" });
		expect(body.reasoning).toEqual({ effort: "medium" });
	});
});
