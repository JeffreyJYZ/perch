/** In-memory MCP peers. No real child, no network, no cursor movement in any test. */
import type { Spawned } from "./stdio.ts";
import type { Fetcher } from "./http.ts";

export interface FakeOptions {
	tools?: { name: string; description?: string; inputSchema?: unknown }[];
	initializeError?: string;
	listError?: string;
	silentMethods?: string[];
	callResult?: (name: string, args: Record<string, unknown>) => unknown;
}

/** The server half: answer one JSON-RPC frame, or nothing for a notification. */
export function answer(line: string, options: FakeOptions): string | undefined {
	let message: { id?: number; method?: string; params?: Record<string, unknown> };
	try {
		message = JSON.parse(line.trim());
	} catch {
		return undefined;
	}
	if (typeof message.id !== "number") return undefined;
	if (options.silentMethods?.includes(message.method ?? "")) return undefined;
	const reply = (result?: unknown, error?: string): string =>
		JSON.stringify(
			error
				? { jsonrpc: "2.0", id: message.id, error: { code: -32000, message: error } }
				: { jsonrpc: "2.0", id: message.id, result },
		);
	if (message.method === "initialize") {
		return options.initializeError
			? reply(undefined, options.initializeError)
			: reply({ protocolVersion: "2024-11-05", capabilities: {}, serverInfo: { name: "fake", version: "1" } });
	}
	if (message.method === "tools/list") {
		return options.listError ? reply(undefined, options.listError) : reply({ tools: options.tools ?? [] });
	}
	if (message.method === "tools/call") {
		const name = typeof message.params?.name === "string" ? message.params.name : "";
		const args = (message.params?.arguments ?? {}) as Record<string, unknown>;
		const result = options.callResult
			? options.callResult(name, args)
			: { content: [{ type: "text", text: `${name}:${JSON.stringify(args)}` }] };
		return reply(result);
	}
	return reply(undefined, `unknown method ${message.method ?? ""}`);
}

export interface FakeChild extends Spawned {
	readonly frames: string[];
	readonly killed: boolean;
	emit(line: string): void;
	finish(): void;
}

/** A child whose writes are captured and whose stdout is an in-memory stream. */
export function fakeChild(options: FakeOptions = {}): FakeChild {
	const encoder = new TextEncoder();
	const frames: string[] = [];
	const queue: Uint8Array[] = [];
	let killed = false;
	let done = false;
	let wake: (() => void) | undefined;
	const push = (line: string): void => {
		queue.push(encoder.encode(`${line}\n`));
		wake?.();
		wake = undefined;
	};
	return {
		frames,
		get killed() {
			return killed;
		},
		write: (line) => {
			frames.push(line);
			const response = answer(line, options);
			if (response) push(response);
		},
		read: async function* () {
			while (!done || queue.length > 0) {
				if (queue.length > 0) {
					const chunk = queue.shift();
					if (chunk) yield chunk;
					continue;
				}
				await new Promise<void>((resolve) => {
					wake = resolve;
				});
			}
		},
		kill: () => {
			killed = true;
			done = true;
			wake?.();
			wake = undefined;
		},
		emit: push,
		finish: () => {
			done = true;
			wake?.();
			wake = undefined;
		},
	};
}

/** HTTP peer: one reply per POST, recording the exact body sent. */
export function fakeFetch(options: FakeOptions = {}): Fetcher & { bodies: string[] } {
	const bodies: string[] = [];
	const fetcher = async (_url: string, init: RequestInit): Promise<Response> => {
		const body = typeof init.body === "string" ? init.body : "";
		bodies.push(body);
		const response = answer(body, options) ?? "";
		return new Response(response, {
			headers: { "content-type": "application/json", "mcp-session-id": "session-1" },
		});
	};
	return Object.assign(fetcher, { bodies });
}
