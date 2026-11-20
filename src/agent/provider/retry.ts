// Bounded retry for provider failures. Only failures that arrive before any
// output was shown are retried: asking again after a delta would duplicate it.

export const MAX_ATTEMPTS = 5;
const BASE_MS = 100;
const CAP_MS = 2_000;
const MAX_WAIT_MS = 30_000;
const SLICE_MS = 50;

const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504, 529]);

export class ProviderError extends Error {
	constructor(
		message: string,
		readonly status?: number,
		readonly body?: string,
	) {
		super(message);
		this.name = "ProviderError";
	}
}

export function normalize(err: unknown): Error {
	return err instanceof Error ? err : new ProviderError(String(err));
}

export function abortError(): Error {
	const err = new Error("Aborted");
	err.name = "AbortError";
	return err;
}

export function isAbort(err: unknown, signal: AbortSignal): boolean {
	return signal.aborted || (err instanceof Error && err.name === "AbortError");
}

export interface RetryInput {
	/** Failures seen so far. */
	attempt: number;
	/** Present when the provider answered with a non-2xx status. */
	status?: number;
	headers?: Headers;
	/** True once a text/reasoning/tool-call chunk reached the consumer. */
	shown: boolean;
	/** The body ended without `[DONE]`. */
	truncated?: boolean;
}

export interface RetryDecision {
	attempt: number;
	delayMs: number;
}

/** Decide whether to ask again and how long to wait, or stop. */
export function decideRetry(input: RetryInput): RetryDecision | null {
	if (input.shown) return null;
	const retryable = input.truncated
		? true
		: input.status === undefined
			? true // transport error
			: RETRYABLE_STATUS.has(input.status);
	if (!retryable) return null;
	const attempt = input.attempt + 1;
	if (attempt >= MAX_ATTEMPTS) return null;
	const headerDelay = input.headers ? retryAfterMs(input.headers) : undefined;
	const delayMs = headerDelay ?? backoff(attempt);
	return { attempt, delayMs };
}

function backoff(attempt: number): number {
	return Math.min(BASE_MS * 2 ** (attempt - 1), CAP_MS);
}

/** A `retry-after` in seconds or HTTP-date, clamped, or undefined when absent/invalid. */
export function retryAfterMs(headers: Headers): number | undefined {
	const raw = headers.get("retry-after");
	if (!raw) return undefined;
	const seconds = Number(raw);
	if (Number.isFinite(seconds) && seconds >= 0) {
		return Math.min(seconds * 1000, MAX_WAIT_MS);
	}
	const at = Date.parse(raw);
	if (!Number.isNaN(at)) return Math.min(Math.max(0, at - Date.now()), MAX_WAIT_MS);
	return undefined;
}

/** Sleep in short slices so a cancellation is noticed promptly. */
export async function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
	let left = ms;
	while (left > 0) {
		if (signal.aborted) throw abortError();
		const slice = Math.min(left, SLICE_MS);
		await new Promise<void>((resolve, reject) => {
			const onAbort = () => {
				clearTimeout(timer);
				reject(abortError());
			};
			const timer = setTimeout(() => {
				signal.removeEventListener("abort", onAbort);
				resolve();
			}, slice);
			signal.addEventListener("abort", onAbort, { once: true });
		});
		left -= slice;
	}
}
