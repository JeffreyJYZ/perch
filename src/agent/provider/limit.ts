/**
 * Rate-limit headers, read as unknown data and narrowed to finite numbers.
 * No header, a partial pair, or a non-finite value yields nothing at all —
 * never a zero that would draw a fake `0/0` tray.
 */

import type { LimitReport } from "../../protocol.ts";

/** The event the loop emits once per successful provider response. */
export type LimitEvent = { type: "limit" } & LimitReport;

/** A done chunk may carry the response's limit alongside its usage. */
export type LimitChunk = { type: "done"; usage?: unknown; limit?: LimitReport };

const FIELDS = {
	remainingRequests: "x-ratelimit-remaining-requests",
	limitRequests: "x-ratelimit-limit-requests",
	remainingTokens: "x-ratelimit-remaining-tokens",
	limitTokens: "x-ratelimit-limit-tokens",
} as const;

function valuesOf(headers: unknown): Map<string, string> {
	const out = new Map<string, string>();
	if (!headers || typeof headers !== "object") return out;
	const source = headers as Headers & Record<string, unknown>;
	if (typeof source.forEach === "function") {
		// Fetch Headers: the canonical names are lowercased already; keep every casing.
		source.forEach((value, key) => out.set(String(key).toLowerCase(), String(value)));
		return out;
	}
	for (const [key, value] of Object.entries(source)) {
		if (typeof value === "string" || typeof value === "number") {
			out.set(key.toLowerCase(), String(value));
		}
	}
	return out;
}

/** One complete pair (remaining + limit) is needed before anything is reported. */
export function readLimit(headers: unknown): LimitReport | undefined {
	const values = valuesOf(headers);
	if (!values.size) return undefined;
	const number = (name: string): number | undefined => {
		const raw = values.get(name)?.trim();
		if (!raw) return undefined;
		const parsed = Number(raw);
		return Number.isFinite(parsed) ? parsed : undefined;
	};
	const remainingRequests = number(FIELDS.remainingRequests);
	const limitRequests = number(FIELDS.limitRequests);
	const remainingTokens = number(FIELDS.remainingTokens);
	const limitTokens = number(FIELDS.limitTokens);
	const requests =
		remainingRequests !== undefined && limitRequests !== undefined
			? { remainingRequests, limitRequests }
			: {};
	const tokens =
		remainingTokens !== undefined && limitTokens !== undefined
			? { remainingTokens, limitTokens }
			: {};
	if (Object.keys(requests).length === 0 && Object.keys(tokens).length === 0) return undefined;
	return { source: "headers", ...requests, ...tokens };
}

/** The event shape is one place; the loop only adds it to the session bus. */
export function limitEvent(info: LimitReport): LimitEvent {
	return { type: "limit", ...info };
}

/** Pass chunks through, handing any response limit to `emit` once on its done chunk. */
export function watchLimits<T extends { type: string }>(
	chunks: AsyncGenerator<T>,
	emit: (info: LimitReport) => void,
): AsyncGenerator<T> {
	return (async function* () {
		for await (const chunk of chunks) {
			const info = (chunk as LimitChunk).limit;
			if (chunk.type === "done" && info) emit(info);
			yield chunk;
		}
	})();
}
