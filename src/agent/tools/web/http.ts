/** Network plumbing shared by the only two tools allowed online: fetch and search. */

export interface FetchResponse {
	readonly ok: boolean;
	readonly status: number;
	readonly statusText?: string;
	text(): Promise<string>;
	json(): Promise<unknown>;
}

/** Injected in tests so no test ever reaches the internet. */
export type FetchFn = (url: string, init?: { signal?: AbortSignal }) => Promise<FetchResponse>;

export function defaultFetch(url: string, init?: { signal?: AbortSignal }): Promise<FetchResponse> {
	return globalThis.fetch(url, init) as unknown as Promise<FetchResponse>;
}

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

/** Confinement for network tools: only absolute http(s) URLs are accepted. */
export function checkHttpUrl(raw: unknown, tool: string): UrlCheck {
	if (typeof raw !== "string" || raw.trim() === "") {
		return { ok: false, reason: `${tool} needs a non-empty URL` };
	}
	let parsed: URL;
	try {
		parsed = new URL(raw);
	} catch {
		return { ok: false, reason: `${tool} could not parse URL "${raw}"` };
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		return { ok: false, reason: `${tool} refuses non-http(s) URL "${raw}"` };
	}
	return { ok: true, url: parsed.toString() };
}

export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

export interface CappedText {
	text: string;
	chars: number;
	kept: number;
	omitted: number;
	truncated: boolean;
}

/** Bounded output: the cut is named inside the text so the model cannot miss it. */
export function capText(source: string, max: number): CappedText {
	if (source.length <= max) {
		return { text: source, chars: source.length, kept: source.length, omitted: 0, truncated: false };
	}
	const kept = source.slice(0, max);
	const omitted = source.length - max;
	return {
		text: `${kept}\n[truncated ${omitted} characters of ${source.length}]`,
		chars: source.length,
		kept: max,
		omitted,
		truncated: true,
	};
}
