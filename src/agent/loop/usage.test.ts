import { expect, test } from "bun:test";
import type { ModelInfo } from "../../protocol.ts";
import type { SessionBus } from "./events.ts";
import type { Stream, Wire } from "./round.ts";
import { meterTurn, readUsage, sumUsage, trackUsage, usageReport } from "./usage.ts";

const model = (context?: number, pricing?: ModelInfo["pricing"]): ModelInfo => ({
	id: "m",
	name: "m",
	context,
	pricing,
});

const rounds = [
	{ prompt_tokens: 9_000, completion_tokens: 120, prompt_tokens_details: { cached_tokens: 200 } },
	{ prompt_tokens: 3_000, completion_tokens: 180, prompt_tokens_details: { cached_tokens: 100 } },
];

const wire: Wire = { baseUrl: "x", apiKey: "x", model: "m" };

test("readUsage narrows an unknown done payload without inventing tokens", () => {
	expect(readUsage(undefined)).toBeUndefined();
	expect(readUsage({ nonsense: 1 })).toBeUndefined();
	expect(readUsage(rounds[0])).toEqual({ input: 9_000, cacheRead: 200, output: 120 });
	expect(readUsage({ input_tokens: 4, output_tokens: 2 })).toEqual({
		input: 4,
		cacheRead: 0,
		output: 2,
	});
});

test("usage sums every round and counts cache reads in the prompt", () => {
	const tokens = sumUsage(rounds);
	expect(tokens).toEqual({ input: 12_000, cacheRead: 300, output: 300 });
	const report = usageReport(tokens, model(200_000));
	expect(report.prompt).toBe(12_300);
	expect(report.percent).toBeCloseTo(6.15, 8);
});

test("a model with no stated price shows tokens and no money field", () => {
	const report = usageReport(sumUsage(rounds), model(200_000));
	expect(report.prompt).toBe(12_300);
	expect("cost" in report).toBe(false);
	const unlisted = usageReport(sumUsage(rounds));
	expect("cost" in unlisted).toBe(false);
	expect("contextWindow" in unlisted).toBe(false);
});

test("a stated price gives the prompt and completion arithmetic", () => {
	const priced = model(200_000, { prompt: 0.0000003, completion: 0.0000017 });
	const report = usageReport(sumUsage(rounds), priced);
	expect(report.cost).toBeCloseTo(0.0042, 8);
	// A stated zero price is a price, not a missing one.
	expect(usageReport(sumUsage(rounds), model(200_000, { prompt: 0 })).cost).toBe(0);
});

test("trackUsage tallies done chunks and emits one usage event at turn end", async () => {
	const stream: Stream = async function* () {
		yield { type: "text", text: "hi" };
		yield { type: "done", usage: rounds[0] };
		yield { type: "done", usage: rounds[1] };
	};
	const emitted: Array<{ session: string; event: unknown }> = [];
	const bus = {
		emit(session: string, event: unknown) {
			emitted.push({ session, event });
		},
	} as unknown as SessionBus;
	const meter = trackUsage(stream);
	const seen: string[] = [];
	for await (const chunk of meter.stream(wire, [], [], new AbortController().signal)) {
		if (chunk.type !== "done") seen.push(chunk.type);
	}
	await meter.finish({
		wire: () => wire,
		bus,
		session: "s",
		list: async () => [model(200_000, { prompt: 0.0000003, completion: 0.0000017 })],
	});
	expect(seen).toEqual(["text"]);
	expect(emitted.length).toBe(1);
	expect(emitted[0].session).toBe("s");
	expect(emitted[0].event).toMatchObject({
		type: "usage",
		usage: { input: 12_000, cacheRead: 300, output: 300, prompt: 12_300, contextWindow: 200_000 },
	});
});

test("meterTurn is one call site: it wraps the stream and returns the lone end-of-turn report", async () => {
	const stream: Stream = async function* () {
		yield { type: "done", usage: rounds[0] };
		yield { type: "done", usage: rounds[1] };
	};
	const emitted: unknown[] = [];
	const bus = { emit(_session: string, event: unknown) { emitted.push(event); } } as unknown as SessionBus;
	const deps = { stream, wire: () => wire, bus, session: "s", list: async () => [model(200_000)] };
	const report = meterTurn(deps);
	for await (const _chunk of deps.stream(wire, [], [], new AbortController().signal)) {
		// drain the wrapped stream
	}
	await report();
	expect(emitted.length).toBe(1);
	expect(emitted[0]).toMatchObject({ type: "usage", usage: { prompt: 12_300, contextWindow: 200_000 } });
});
