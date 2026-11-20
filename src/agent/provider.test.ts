import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { listModels, streamChat, type StreamChunk } from "./provider";
import { auth, capture, collect, delta, enc, sse, WIRE } from "./provider/testing";

const DONE = "[DONE]";
const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;

beforeEach(() => {
	fake = capture();
});
afterEach(() => {
	fake.restore(realFetch);
});

function run(tools: unknown[] = []): Promise<StreamChunk[]> {
	return collect(streamChat(WIRE, [{ role: "user", content: "hi" }], tools, new AbortController().signal));
}

describe("streamChat", () => {
	it("yields text deltas as they arrive, then done with usage", async () => {
		fake.install(async () =>
			sse([
				delta({ content: "Hel" }),
				delta({ content: "lo" }),
				JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 4 } }),
				DONE,
			]),
		);
		const chunks = await run();
		expect(chunks).toEqual([
			{ type: "text", text: "Hel" },
			{ type: "text", text: "lo" },
			{ type: "done", usage: { prompt_tokens: 10, completion_tokens: 4 } },
		]);
	});

	it("posts a streaming request and never exposes the key in output", async () => {
		fake.install(async () => sse([DONE]));
		await run();
		expect(fake.calls.length).toBe(1);
		const call = fake.calls[0]!;
		expect(call.url).toBe("https://api.test/v1/chat/completions");
		const body = JSON.parse(String(call.init?.body));
		expect(body.stream).toBe(true);
		expect(body.stream_options).toEqual({ include_usage: true });
		expect(body.tools).toBeUndefined();
		expect(auth(call.init).authorization).toBe("Bearer SECRET-KEY");
	});

	it("sends tools when present", async () => {
		fake.install(async () => sse([DONE]));
		const tools = [{ type: "function", function: { name: "search" } }];
		await run(tools);
		expect(JSON.parse(String(fake.calls[0]!.init?.body)).tools).toEqual(tools);
	});

	it("accumulates a tool call across deltas, emitting it whole on finish_reason", async () => {
		fake.install(async () =>
			sse([
				delta({ tool_calls: [{ index: 0, id: "c1", function: { name: "search" } }] }),
				delta({ tool_calls: [{ index: 0, function: { arguments: "{\"q\":" } }] }),
				delta({ tool_calls: [{ index: 0, function: { arguments: "\"x\"}" } }] }),
				delta({}, { finish_reason: "tool_calls" }),
				DONE,
			]),
		);
		const chunks = await run();
		expect(chunks[0]).toEqual({
			type: "tool_calls",
			calls: [{ id: "c1", name: "search", args: '{"q":"x"}' }],
		});
		expect(chunks.at(-1)!.type).toBe("done");
	});

	it("flushes accumulated calls at stream end when no finish_reason arrives", async () => {
		fake.install(async () =>
			sse([
				delta({ tool_calls: [{ index: 0, id: "c2", function: { name: "get", arguments: "42" } }] }),
				DONE,
			]),
		);
		expect((await run())[0]).toEqual({
			type: "tool_calls",
			calls: [{ id: "c2", name: "get", args: "42" }],
		});
	});

	it("maps both reasoning field names to reasoning chunks", async () => {
		fake.install(async () =>
			sse([delta({ reasoning: "think " }), delta({ reasoning_content: "hard" }), DONE]),
		);
		expect(await run()).toEqual([
			{ type: "reasoning", text: "think " },
			{ type: "reasoning", text: "hard" },
			{ type: "done", usage: undefined },
		]);
	});

	it("retries 429 with retry-after 0 once, then succeeds", async () => {
		let n = 0;
		fake.install(async () => {
			if (n++ === 0) return new Response("slow", { status: 429, headers: { "retry-after": "0" } });
			return sse([delta({ content: "ok" }), DONE]);
		});
		const chunks = await run();
		expect(fake.calls.length).toBe(2);
		expect(chunks[0]).toEqual({ type: "text", text: "ok" });
	});

	it("does not retry a 401", async () => {
		fake.install(async () => new Response("no", { status: 401 }));
		let error: unknown;
		try {
			await run();
		} catch (err) {
			error = err;
		}
		expect((error as { status?: number }).status).toBe(401);
		expect(fake.calls.length).toBe(1);
	});

	it("never retries once text has been shown", async () => {
		let n = 0;
		fake.install(async () => {
			const stream = new ReadableStream<Uint8Array>({
				pull(controller) {
					if (n++ === 0) {
						controller.enqueue(enc.encode(`data: ${delta({ content: "partial" })}\n\n`));
					} else {
						controller.error(new Error("cut"));
					}
				},
			});
			return new Response(stream, { status: 200 });
		});
		const seen: StreamChunk[] = [];
		let error: unknown;
		try {
			for await (const chunk of streamChat(WIRE, [], [], new AbortController().signal)) {
				seen.push(chunk);
			}
		} catch (err) {
			error = err;
		}
		expect(seen).toEqual([{ type: "text", text: "partial" }]);
		expect(fake.calls.length).toBe(1);
		expect(error).toBeDefined();
	});

	it("retries a transport error that happens before any output", async () => {
		let n = 0;
		fake.install(async () => {
			if (n++ === 0) throw new Error("socket");
			return sse([delta({ content: "recovered" }), DONE]);
		});
		expect((await run())[0]).toEqual({ type: "text", text: "recovered" });
		expect(fake.calls.length).toBe(2);
	});

	it("stops a retry wait on abort", async () => {
		const controller = new AbortController();
		fake.install(async () => new Response("slow", { status: 429, headers: { "retry-after": "5" } }));
		setTimeout(() => controller.abort(), 15);
		let error: unknown;
		try {
			await collect(streamChat(WIRE, [], [], controller.signal));
		} catch (err) {
			error = err;
		}
		expect((error as Error).name).toBe("AbortError");
		expect(fake.calls.length).toBe(1);
	});
});

describe("listModels", () => {
	it("GETs /models, sorts, deduplicates and never includes the key", async () => {
		fake.install(async () =>
			Response.json({
				data: [
					{ id: "b", name: "Bee", context_length: 8192 },
					{ id: "a" },
					{ id: "b", context_length: 4096 },
				],
				models: [{ name: "c" }],
			}),
		);
		const models = await listModels(WIRE);
		expect(models.map((m) => m.id)).toEqual(["a", "b", "c"]);
		expect(models[1]).toEqual({ id: "b", name: "Bee", context: 8192 });
		expect(fake.calls[0]!.url).toBe("https://api.test/v1/models");
		expect(auth(fake.calls[0]!.init).authorization).toBe("Bearer SECRET-KEY");
		expect(JSON.stringify(models).includes("SECRET-KEY")).toBe(false);
	});
});
