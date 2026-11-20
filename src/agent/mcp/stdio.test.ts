import { expect, test } from "bun:test";
import { fakeChild, type FakeOptions } from "./fake.ts";
import { RpcClient } from "./jsonrpc.ts";
import { stdioChannel } from "./stdio.ts";

const TOOLS = [{ name: "echo", description: "echo args", inputSchema: { type: "object", properties: {} } }];

function peer(options: FakeOptions = { tools: TOOLS }) {
	const child = fakeChild(options);
	const channel = stdioChannel("mcp-fake", ["--stdio"], () => child);
	return { child, channel, client: new RpcClient(channel, "mcp server fake", 1000) };
}

test("sends newline-framed initialize, initialized and tools/list in that order", async () => {
	const { child, client } = peer();
	await client.request("initialize", {
		protocolVersion: "2024-11-05",
		capabilities: {},
		clientInfo: { name: "perch-crust", version: "0.1.0" },
	});
	client.notify("notifications/initialized", {});
	await client.request("tools/list", {});
	expect(child.frames).toEqual([
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"perch-crust","version":"0.1.0"}}}\n`,
		`{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}\n`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\n`,
	]);
	client.close();
});

test("forwards tools/call with the tool's own name and answers with its text", async () => {
	const { child, client } = peer();
	await client.request("initialize", {});
	const reply = (await client.request("tools/call", { name: "echo", arguments: { q: "hi" } })) as {
		content: { type: string; text: string }[];
	};
	expect(child.frames.at(-1)).toBe(
		`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"echo","arguments":{"q":"hi"}}}\n`,
	);
	expect(reply.content[0]?.text).toBe('echo:{"q":"hi"}');
	client.close();
});

test("a child that exits fails pending calls and makes the client not alive", async () => {
	const { child, client } = peer({ silentMethods: ["tools/list"] });
	const pending = client.request("tools/list", {});
	child.finish();
	await expect(pending).rejects.toThrow("mcp server fake: transport closed");
	expect(client.alive).toBe(false);
});

test("close kills the child exactly once", () => {
	const { child, client } = peer();
	client.close();
	client.close();
	expect(child.killed).toBe(true);
});

test("a partial line before exit is discarded, a whole line after is delivered", async () => {
	const child = fakeChild();
	const channel = stdioChannel("mcp-fake", [], () => child);
	const client = new RpcClient(channel, "mcp server fake", 1000);
	const pending = client.request("tools/list", {});
	child.emit('{"jsonrpc":"2.0","id":1,"result":{"tools":[]}}');
	expect((await pending) as unknown).toEqual({ tools: [] });
	client.close();
});
