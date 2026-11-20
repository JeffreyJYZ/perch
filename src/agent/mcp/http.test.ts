import { expect, test } from "bun:test";
import { fakeFetch } from "./fake.ts";
import { httpChannel, responseBody } from "./http.ts";
import { RpcClient } from "./jsonrpc.ts";

const TOOLS = [{ name: "ping", inputSchema: { type: "object" } }];

test("posts JSON-RPC frames and keeps the session id for the next request", async () => {
	const fetcher = fakeFetch({ tools: TOOLS });
	const client = new RpcClient(httpChannel("http://example.test/mcp", fetcher), "mcp server remote", 1000);
	await client.request("initialize", { protocolVersion: "2024-11-05" });
	client.notify("notifications/initialized", {});
	await client.request("tools/list", {});
	expect(fetcher.bodies).toEqual([
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05"}}\n`,
		`{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}\n`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\n`,
	]);
	client.close();
});

test("the second POST carries the session id handed back by the first", async () => {
	const fetcher = fakeFetch({ tools: TOOLS });
	const headers: Record<string, string>[] = [];
	const client = new RpcClient(
		httpChannel("http://example.test/mcp", async (url, init) => {
			headers.push(init.headers as Record<string, string>);
			return await fetcher(url, init);
		}),
		"mcp server remote",
		1000,
	);
	await client.request("initialize", {});
	await client.request("tools/list", {});
	expect(headers[0]?.accept).toBe("application/json, text/event-stream");
	expect(headers[0]?.["mcp-session-id"]).toBeUndefined();
	expect(headers[1]?.["mcp-session-id"]).toBe("session-1");
	client.close();
});

test("an SSE data line is read as the JSON reply", () => {
	const line = 'data: {"jsonrpc":"2.0","id":1,"result":{"tools":[]}}';
	expect(responseBody(`event: message\n${line}\n\n`)).toBe('{"jsonrpc":"2.0","id":1,"result":{"tools":[]}}');
	expect(responseBody('{"jsonrpc":"2.0","id":1,"result":null}')).toBe(
		'{"jsonrpc":"2.0","id":1,"result":null}',
	);
});

test("a fetch failure closes the channel and fails the pending request", async () => {
	const client = new RpcClient(
		httpChannel("http://example.test/mcp", async () => {
			throw new Error("connection refused");
		}),
		"mcp server remote",
		1000,
	);
	const pending = client.request("initialize", {});
	await expect(pending).rejects.toThrow("transport closed");
	expect(client.alive).toBe(false);
});
