// OpenAI-compatible streaming chat client. No dependency beyond the platform's
// `fetch`; the API key is sent as a bearer header and never logged or returned.

import { log } from "../log.ts";
import type { LimitReport, ModelInfo } from "../protocol";
import { readLimit, type LimitChunk } from "./provider/limit";
import {
	abortableSleep,
	abortError,
	decideRetry,
	isAbort,
	normalize,
	ProviderError,
} from "./provider/retry";
import { SseDecoder } from "./provider/sse";
import { chatUrl, modelsUrl, parseModels, requestBody } from "./provider/url";
import {
	decodeEvent,
	flushCalls,
	type Acc,
	type StreamChunk,
	type Wire,
} from "./provider/wire";

export type { StreamChunk, Wire } from "./provider/wire";

/** The provider's chunk plus the optional rate-limit snapshot of its response. */
type ProviderChunk = StreamChunk | LimitChunk;

function requestHeaders(apiKey: string, accept: string): Record<string, string> {
	const headers: Record<string, string> = { "content-type": "application/json", accept };
	if (apiKey) headers.authorization = `Bearer ${apiKey}`;
	return headers;
}

export async function* streamChat(
	wire: Wire,
	messages: unknown[],
	tools: unknown[],
	signal: AbortSignal,
): AsyncGenerator<ProviderChunk> {
	const url = chatUrl(wire.baseUrl);
	const body = requestBody(wire.model, messages, tools, { baseUrl: wire.baseUrl, variant: wire.variant });
	let attempt = 0;

	for (;;) {
		if (signal.aborted) throw abortError();
		let response: Response;
		try {
			response = await globalThis.fetch(url, {
				method: "POST",
				headers: requestHeaders(wire.apiKey, "text/event-stream"),
				body,
				signal,
			});
		} catch (err) {
			if (isAbort(err, signal)) throw err;
			const decision = decideRetry({ attempt, shown: false });
			if (!decision) throw normalize(err);
			attempt = decision.attempt;
			await abortableSleep(decision.delayMs, signal);
			continue;
		}

		if (!response.ok) {
			let errorBody = "";
			try {
				errorBody = (await response.text()).slice(0, 512);
			} catch {
				/* the status is enough */
			}
			// Status and a short body only: no bearer header, no prompt, no full response.
			log.warn("provider non-2xx", { status: response.status, body: errorBody.slice(0, 256) });
			const failure = new ProviderError(`provider ${response.status}`, response.status, errorBody);
			const decision = decideRetry({
				attempt,
				status: response.status,
				headers: response.headers,
				shown: false,
			});
			if (!decision) throw failure;
			attempt = decision.attempt;
			await abortableSleep(decision.delayMs, signal);
			continue;
		}

		// Parsed once from this response's own headers. No pair means no field on
		// the done chunk, so the loop emits no event and the page draws nothing.
		const limit: LimitReport | undefined = readLimit(response.headers);

		const reader = response.body?.getReader();
		if (!reader) {
			const decision = decideRetry({ attempt, shown: false, truncated: true });
			if (!decision) throw new ProviderError("provider returned no body");
			attempt = decision.attempt;
			await abortableSleep(decision.delayMs, signal);
			continue;
		}

		const decoder = new SseDecoder();
		const calls = new Map<number, Acc>();
		let usage: unknown;
		let shown = false;
		let sawDone = false;
		let streamError: unknown;

		const apply = (event: string): StreamChunk[] => {
			const decoded = decodeEvent(event, calls);
			if (decoded.done) {
				sawDone = true;
				return [];
			}
			if (decoded.usage !== undefined) usage = decoded.usage;
			const chunks = [...decoded.chunks];
			if (decoded.finish) flushCalls(calls, chunks);
			return chunks;
		};
		const emit = async function* (chunks: StreamChunk[]): AsyncGenerator<StreamChunk> {
			for (const chunk of chunks) {
				if (chunk.type !== "done") shown = true;
				yield chunk;
			}
		};
		const drain = (events: string[]) => {
			const chunks: StreamChunk[] = [];
			for (const event of events) {
				chunks.push(...apply(event));
				if (sawDone) break;
			}
			return chunks;
		};

		try {
			while (!sawDone) {
				const part = await reader.read();
				if (part.done) break;
				yield* emit(drain(decoder.feed(part.value)));
			}
			if (!sawDone) yield* emit(drain(decoder.finish()));
		} catch (err) {
			streamError = err;
		} finally {
			if (!sawDone) {
				try {
					await reader.cancel();
				} catch {
					/* body already closed */
				}
			}
			try {
				reader.releaseLock();
			} catch {
				/* already released */
			}
		}

		if (streamError) {
			if (isAbort(streamError, signal) || shown) throw normalize(streamError);
			const decision = decideRetry({ attempt, shown: false, truncated: true });
			if (!decision) throw normalize(streamError);
			attempt = decision.attempt;
			await abortableSleep(decision.delayMs, signal);
			continue;
		}
		if (!sawDone) {
			if (shown) throw new ProviderError("stream truncated after output");
			const decision = decideRetry({ attempt, shown: false, truncated: true });
			if (!decision) throw new ProviderError("stream truncated");
			attempt = decision.attempt;
			await abortableSleep(decision.delayMs, signal);
			continue;
		}

		const tail: ProviderChunk[] = [];
		flushCalls(calls, tail);
		const done: LimitChunk = { type: "done", usage };
		if (limit) done.limit = limit;
		tail.push(done);
		for (const chunk of tail) yield chunk;
		return;
	}
}

export async function listModels(
	wire: Pick<Wire, "baseUrl" | "apiKey">,
): Promise<ModelInfo[]> {
	const response = await globalThis.fetch(modelsUrl(wire.baseUrl), {
		headers: requestHeaders(wire.apiKey, "application/json"),
	});
	if (!response.ok) {
		const body = (await response.text()).slice(0, 256);
		log.warn("provider non-2xx", { status: response.status, body });
		throw new ProviderError(`model list ${response.status}`, response.status);
	}
	return parseModels(await response.text());
}
