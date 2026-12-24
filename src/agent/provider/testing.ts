// Shared fake-fetch helpers. No code here opens a socket.

import type { StreamChunk } from "./wire";

export const enc = new TextEncoder();
export const WIRE = { baseUrl: "https://api.test/v1", apiKey: "SECRET-KEY", model: "m1" };

export function delta(value: unknown, extra: Record<string, unknown> = {}): string {
	return JSON.stringify({ choices: [{ index: 0, delta: value, ...extra }] });
}

export function sse(lines: string[], init: ResponseInit = {}): Response {
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			for (const line of lines) controller.enqueue(enc.encode(`data: ${line}\n\n`));
			controller.close();
		},
	});
	return new Response(stream, { status: 200, ...init });
}

export function capture() {
	const calls: { url: string; init?: RequestInit }[] = [];
	const install = (fn: (url: string, init?: RequestInit) => Promise<Response>) => {
		globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
			calls.push({ url: String(url), init });
			return fn(String(url), init);
		}) as typeof fetch;
	};
	const restore = (original: typeof fetch) => {
		globalThis.fetch = original;
	};
	return { calls, install, restore };
}

export async function collect(gen: AsyncGenerator<StreamChunk>): Promise<StreamChunk[]> {
	const out: StreamChunk[] = [];
	for await (const chunk of gen) out.push(chunk);
	return out;
}

export function auth(init?: RequestInit): Record<string, string> {
	return (init?.headers ?? {}) as Record<string, string>;
}
