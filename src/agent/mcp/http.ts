/** HTTP transport: one JSON-RPC request per POST, with the session id kept between calls. */
import type { Channel } from "./jsonrpc.ts";

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** streamable-http answers either JSON or an SSE `data:` line. Take the first full message. */
export function responseBody(text: string): string {
	for (const line of text.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (trimmed.startsWith("data:")) {
			const data = trimmed.slice(5).trim();
			if (data && data !== "[DONE]") return data;
		}
	}
	return text.trim();
}

export function httpChannel(url: string, fetcher: Fetcher = fetch): Channel {
	const messages: ((frame: string) => void)[] = [];
	const closers: (() => void)[] = [];
	let alive = true;
	let session = "";

	const finish = (): void => {
		alive = false;
		for (const listener of [...closers]) listener();
	};

	return {
		get alive() {
			return alive;
		},
		onMessage: (listener) => messages.push(listener),
		onClose: (listener) => closers.push(listener),
		send: (line) => {
			void (async () => {
				try {
					const response = await fetcher(url, {
						method: "POST",
						headers: {
							"content-type": "application/json",
							accept: "application/json, text/event-stream",
							...(session ? { "mcp-session-id": session } : {}),
						},
						body: line,
					});
					const id = response.headers.get("mcp-session-id");
					if (id) session = id;
					const body = responseBody(await response.text());
					if (body) for (const listener of [...messages]) listener(body);
				} catch {
					finish();
				}
			})();
		},
		close: finish,
	};
}
