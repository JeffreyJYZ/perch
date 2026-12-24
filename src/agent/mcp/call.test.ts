import { expect, test } from "bun:test";
import { ToolRegistry } from "../tools/registry.ts";
import type { ToolCall, ToolContext, ToolResult } from "../tools/types.ts";
import type { McpServerConfig } from "./config.ts";
import { type FakeOptions, fakeChild } from "./fake.ts";
import { McpHost } from "./host.ts";

const FILES: McpServerConfig = { name: "files", transport: "stdio", command: "mcp-files" };
const TOOLS = [{ name: "echo", description: "echo args", inputSchema: { type: "object" } }];
const ctx: ToolContext = { signal: new AbortController().signal, worktree: process.cwd() };

async function setup(options: FakeOptions = { tools: TOOLS }) {
	const child = fakeChild(options);
	const notes: string[] = [];
	const host = new McpHost(new ToolRegistry(), {
		spawn: () => child,
		fetcher: async () => new Response(""),
		timeoutMs: 1000,
		note: (line) => notes.push(line),
	});
	await host.reconcile([FILES]);
	const call = (args: unknown, raw?: string): ToolCall => ({
		id: "c1",
		name: "mcp__files__echo",
		args: raw ?? JSON.stringify(args),
	});
	return { host, child, notes, call };
}

test("a call forwards tools/call under the un-namespaced name and returns text", async () => {
	const { host, child, notes, call } = await setup();
	const result = (await host.call(call({ q: "hi" }), ctx)) as ToolResult;
	expect(child.frames.at(-1)).toBe(
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"echo","arguments":{"q":"hi"}}}\n`,
	);
	expect(result.output).toBe('echo:{"q":"hi"}');
	expect(result.failed).toBeUndefined();
	expect(notes).toEqual(["mcp files connected: 1 tools", "mcp files.echo: ok"]);
});

test("an isError result is a failed tool result and a failed note", async () => {
	const { host, notes, call } = await setup({
		tools: TOOLS,
		callResult: () => ({ isError: true, content: [{ type: "text", text: "no such file" }] }),
	});
	const result = await host.call(call({ path: "x" }), ctx);
	expect(result).toEqual({ output: "no such file", failed: true });
	expect(notes.at(-1)).toBe("mcp files.echo: failed");
});

test("a stalled answer is bounded and leaves a failed note", async () => {
	const { host, notes, call } = await setup({ tools: TOOLS, silentMethods: ["tools/call"] });
	const result = await host.call(call({}), ctx);
	expect(result.failed).toBe(true);
	expect((result.output as string).startsWith("mcp server files failed to run echo:")).toBe(true);
	expect(notes.at(-1)).toBe("mcp files.echo: failed");
});

test("malformed arguments are refused before anything is sent", async () => {
	const { host, child, notes, call } = await setup();
	const result = await host.call(call(undefined, "{oops"), ctx);
	expect(result.failed).toBe(true);
	expect((result.output as string).startsWith("mcp server files refused echo:")).toBe(true);
	expect(child.frames).toHaveLength(3);
	expect(notes).toHaveLength(1);
});

test("built-in tools keep their old path through the host", async () => {
	const base = new ToolRegistry();
	base.register({ name: "builtin", description: "b", execute: () => ({ output: "still here" }) });
	const host = new McpHost(base, { fetcher: async () => new Response("") });
	expect(await host.call({ id: "c", name: "builtin", args: "{}" }, ctx)).toEqual({ output: "still here" });
});
