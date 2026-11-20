import { expect, test } from "bun:test";
import { ToolRegistry } from "../tools/registry.ts";
import type { McpServerConfig } from "./config.ts";
import { type FakeChild, type FakeOptions, fakeChild, fakeFetch } from "./fake.ts";
import { McpHost } from "./host.ts";

const FILES: McpServerConfig = { name: "files", transport: "stdio", command: "mcp-files", args: ["--root"] };
const TOOLS = [{ name: "echo", description: "echo args", inputSchema: { type: "object" } }];

function harness(options: FakeOptions = { tools: TOOLS }) {
	const children: FakeChild[] = [];
	const notes: string[] = [];
	const base = new ToolRegistry();
	base.register({
		name: "builtin",
		description: "a built-in tool",
		needsApproval: false,
		execute: () => ({ output: "builtin" }),
	});
	const host = new McpHost(base, {
		spawn: () => {
			const child = fakeChild(options);
			children.push(child);
			return child;
		},
		fetcher: fakeFetch(options),
		timeoutMs: 1000,
		note: (line) => notes.push(line),
	});
	return { host, children, notes, base, frames: () => children.flatMap((child) => child.frames) };
}

function specsOf(host: McpHost): string[] {
	return host.specs().map((spec) => (spec as { function: { name: string } }).function.name);
}

test("reconcile connects a server and offers its tools beside the built-ins", async () => {
	const { host, notes } = harness();
	await host.reconcile([FILES]);
	expect(specsOf(host)).toContain("builtin");
	expect(specsOf(host)).toContain("mcp__files__echo");
	expect(host.describe("mcp__files__echo")?.needsApproval).toBe(false);
	expect(host.serverNames()).toEqual(["files"]);
	expect(notes).toEqual(["mcp files connected: 1 tools"]);
});

test("an identical reconcile connects nothing and writes no notes", async () => {
	const { host, children, notes, frames } = harness();
	await host.reconcile([FILES]);
	const sent = frames().length;
	await host.reconcile([FILES]);
	await host.reconcile([FILES]);
	expect(children).toHaveLength(1);
	expect(frames()).toHaveLength(sent);
	expect(notes).toHaveLength(1);
});

test("disabling a server kills its child and removes its tools", async () => {
	const { host, children, notes } = harness();
	await host.reconcile([FILES]);
	await host.reconcile([{ ...FILES, enabled: false }]);
	expect(children[0]?.killed).toBe(true);
	expect(specsOf(host)).not.toContain("mcp__files__echo");
	expect(host.serverNames()).toEqual([]);
	expect(notes).toEqual([
		"mcp files connected: 1 tools",
		"mcp files exited, 1 tools removed",
	]);
});

test("changing a command reconnects only that server", async () => {
	const { host, children, notes } = harness();
	await host.reconcile([FILES, { name: "other", url: "http://other.test/mcp" }]);
	await host.reconcile([{ ...FILES, args: ["--new"] }, { name: "other", url: "http://other.test/mcp" }]);
	// The second server is HTTP (fakeFetch), so only the two stdio files servers spawn children.
	expect(children).toHaveLength(2);
	expect(children[0]?.killed).toBe(true);
	expect(children[1]?.killed).toBe(false);
	expect(notes).toContain("mcp files exited, 1 tools removed");
	expect(notes.filter((line) => line.startsWith("mcp other"))).toHaveLength(1);
});

test("a server that will not start is one note, never a failed turn", async () => {
	const { host, notes } = harness({ initializeError: "bad config" });
	await host.reconcile([FILES]);
	expect(notes).toEqual(["mcp files failed: mcp server files: bad config"]);
	expect(host.failed()).toEqual([["files", "mcp server files: bad config"]]);
	expect(specsOf(host)).not.toContain("mcp__files__echo");
	expect(host.describe("mcp__files__echo")).toBeUndefined();
});

test("a command that cannot be spawned is one note and no tools", async () => {
	const notes: string[] = [];
	const host = new McpHost(new ToolRegistry(), {
		spawn: () => {
			throw new Error("spawn mcp-files ENOENT");
		},
		fetcher: async () => new Response(""),
		timeoutMs: 1000,
		note: (line) => notes.push(line),
	});
	await host.reconcile([FILES]);
	expect(notes).toEqual(["mcp files failed: spawn mcp-files ENOENT"]);
	expect(host.serverNames()).toEqual([]);
	expect(specsOf(host)).toEqual([]);
});

test("a server whose tools/list fails is reported the same way", async () => {
	const { host, notes } = harness({ listError: "no tools for you" });
	await host.reconcile([FILES]);
	expect(notes).toEqual(["mcp files failed: mcp server files: no tools for you"]);
});

test("a failed entry is remembered, not retried on every save", async () => {
	const { host, children, notes } = harness({ initializeError: "bad config" });
	await host.reconcile([FILES]);
	await host.reconcile([FILES]);
	expect(children).toHaveLength(1);
	expect(notes).toHaveLength(1);
});

test("two servers listing the same tool keep separate names", async () => {
	const { host } = harness();
	await host.reconcile([
		FILES,
		{ name: "other", command: "mcp-other" },
	]);
	expect(specsOf(host)).toContain("mcp__files__echo");
	expect(specsOf(host)).toContain("mcp__other__echo");
	expect(host.describe("mcp__other__echo")?.name).toBe("mcp__other__echo");
});

test("close kills every child this host owns", async () => {
	const { host, children } = harness();
	await host.reconcile([FILES, { name: "other", command: "mcp-other" }]);
	host.close();
	expect(children.every((child) => child.killed)).toBe(true);
});
