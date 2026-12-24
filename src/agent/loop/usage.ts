/**
 * What one turn cost, from the provider's own numbers. A model whose listing states no price has
 * no money field at all: printing $0.00 would claim it is free. Cache reads are part of the prompt,
 * so the context figure is input + cache read.
 */
import type { ModelInfo } from "../../protocol.ts";
import { listModels } from "../provider.ts";
import type { SessionBus } from "./events.ts";
import type { Stream, Wire } from "./round.ts";

export interface Tokens {
	input: number;
	cacheRead: number;
	output: number;
}

export interface Usage extends Tokens {
	/** input + cacheRead: the tokens that filled the context window. */
	prompt: number;
	/** The model's stated window, when it has one. */
	contextWindow?: number;
	/** prompt / window, as a percentage, when the window is stated. */
	percent?: number;
	/** Missing means the provider stated no price, not that the model is free. */
	cost?: number;
}

type Obj = Record<string, unknown>;
const obj = (value: unknown): value is Obj => typeof value === "object" && value !== null;
const count = (value: unknown): number =>
	typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;

/** Read one done chunk's usage. Unknown shapes are ignored, never counted as zero tokens. */
export function readUsage(raw: unknown): Tokens | undefined {
	if (!obj(raw)) return undefined;
	const details = obj(raw.prompt_tokens_details) ? raw.prompt_tokens_details : undefined;
	const input = count(raw.prompt_tokens) || count(raw.input_tokens);
	const output = count(raw.completion_tokens) || count(raw.output_tokens);
	const cacheRead = details ? count(details.cached_tokens) : count(raw.cache_read_input_tokens);
	return input || output || cacheRead ? { input, cacheRead, output } : undefined;
}

/** Sum the done chunks of every round in a turn. */
export function sumUsage(raws: readonly unknown[]): Tokens {
	const total: Tokens = { input: 0, cacheRead: 0, output: 0 };
	for (const raw of raws) {
		const one = readUsage(raw);
		if (!one) continue;
		total.input += one.input;
		total.cacheRead += one.cacheRead;
		total.output += one.output;
	}
	return total;
}

/** Combine token totals with the model's own window and price. */
export function usageReport(tokens: Tokens, model?: ModelInfo): Usage {
	const prompt = tokens.input + tokens.cacheRead;
	const report: Usage = { ...tokens, prompt };
	if (model?.context && model.context > 0) {
		report.contextWindow = model.context;
		report.percent = (prompt / model.context) * 100;
	}
	const price = model?.pricing;
	if (price && (price.prompt !== undefined || price.completion !== undefined)) {
		report.cost = prompt * (price.prompt ?? 0) + tokens.output * (price.completion ?? 0);
	}
	return report;
}

/** The one integration point in a turn: wrap its stream, return its one end-of-turn report. */
export function meterTurn(deps: {
	stream: Stream;
	wire: () => Wire;
	bus: SessionBus;
	session: string;
	list?: (wire: Wire) => Promise<ModelInfo[]>;
}): () => Promise<void> {
	const meter = trackUsage(deps.stream);
	deps.stream = meter.stream;
	return () => meter.finish(deps);
}

export interface Meter {
	stream: Stream;
	finish(deps: {
		wire: () => Wire;
		bus: SessionBus;
		session: string;
		/** Injectable so tests can supply a listing without a network. */
		list?: (wire: Wire) => Promise<ModelInfo[]>;
	}): Promise<void>;
}

/** Wrap the turn's stream so the done chunk of each round is tallied, not discarded. */
export function trackUsage(stream: Stream): Meter {
	const usages: unknown[] = [];
	const wrapped: Stream = async function* (wire, messages, tools, signal) {
		for await (const chunk of stream(wire, messages, tools, signal)) {
			if (chunk.type === "done") usages.push(chunk.usage);
			yield chunk;
		}
	};
	return {
		stream: wrapped,
		async finish({ wire, bus, session, list }) {
			let model: ModelInfo | undefined;
			try {
				const current = wire();
				model = (await (list ?? listModels)(current)).find((entry) => entry.id === current.model);
			} catch {
				// No listing means no stated window or price; the tokens still stand.
			}
			bus.emit(session, { type: "usage", usage: usageReport(sumUsage(usages), model) });
		},
	};
}
