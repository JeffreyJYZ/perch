import { afterEach, beforeEach, expect, test } from "bun:test";
import { configureLogger, flushLogger, loggerPaths, resetLogger } from "@/logging";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { COMMANDS } from "./protocol.ts";
import { registerCommands } from "./rpc.ts";
import { createDispatch } from "./rpc/dispatch.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";

let root: string;

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "perch-log-"));
	setDataDir(root);
	configureLogger({ root, level: "debug" });
});
afterEach(async () => {
	await flushLogger();
	resetLogger();
	resetDataDir();
	rmSync(root, { recursive: true, force: true });
});

/** Read the real JSONL the sink wrote; no spy, no in-memory copy of a field. */
async function textAfter(call: () => unknown): Promise<string> {
	try {
		await call();
	} catch {
		// Failure cases are captured in the file, not rethrown by this helper.
	}
	await flushLogger();
	return readFileSync(loggerPaths().file, "utf8");
}

function one(text: string): Record<string, unknown> {
	const rows = text.trim().split("\n");
	expect(rows).toHaveLength(1);
	return JSON.parse(rows[0] as string) as Record<string, unknown>;
}

test("a successful dispatch writes one ok line with name, argument keys and duration", async () => {
	const dispatch = createDispatch({ ping: () => "pong" });
	const line = one(await textAfter(() => dispatch("ping", { id: "a", text: "hi" })));
	expect(line.msg).toBe("dispatch ping ok");
	expect(line.command).toBe("ping");
	expect(line.ok).toBe(true);
	expect(line.shape).toEqual(["id", "text"]);
	expect(line.level).toBe("info");
	expect(line.tag).toBe("perch");
	expect(typeof line.ms).toBe("number");
});

test("a failing dispatch logs the real sentence with ok:false", async () => {
	const dispatch = createDispatch({
		bad: () => {
			throw new Error("provider 429 rate limited");
		},
	});
	const line = one(await textAfter(() => dispatch("bad", {})));
	expect(line.msg).toBe("dispatch bad failed: provider 429 rate limited");
	expect(line.ok).toBe(false);
	expect(line.level).toBe("error");
});

test("an unknown command is itself a named failure", async () => {
	const line = one(await textAfter(() => createDispatch({})("missing", {})));
	expect(line.msg).toBe("dispatch missing failed: unknown command missing");
	expect(line.ok).toBe(false);
});

test("a rejected async dispatch logs after it settles and rethrows the original", async () => {
	const dispatch = createDispatch({
		slow: async () => {
			throw new Error("stream truncated");
		},
	});
	let thrown = "";
	try {
		await dispatch("slow", {});
	} catch (error) {
		thrown = (error as Error).message;
	}
	await flushLogger();
	const line = one(readFileSync(loggerPaths().file, "utf8"));
	expect(thrown).toBe("stream truncated");
	expect(line.msg).toBe("dispatch slow failed: stream truncated");
	expect(line.ok).toBe(false);
});

test("a secret-shaped argument never reaches the file", async () => {
	const secret = "sk-wave11-9f3c-secret-value";
	const prompt = "a private prompt that must not be logged";
	const dispatch = createDispatch({
		save: ({ apiKey, text }) => ({ saved: Boolean(apiKey && text) }),
	});
	const text = await textAfter(() => dispatch("save", { apiKey: secret, text: prompt }));
	// The shape is logged; the values are not — this assertion reads the file itself.
	expect(text).toContain('"apiKey"');
	expect(text).toContain('"text"');
	expect(text).not.toContain(secret);
	expect(text).not.toContain(prompt);
});

test("a page handler goes through the same wrapper and reports the registered count", async () => {
	const commands = new Map<string, (args: Record<string, unknown>) => unknown>();
	const app = {
		command(name: string, handler: (args: Record<string, unknown>) => unknown) {
			commands.set(name, handler);
		},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
	const rpc = registerCommands({ app, mcp });
	expect(rpc.count).toBe(COMMANDS.length);
	const text = await textAfter(() => commands.get("session.list")?.({}));
	const line = one(text);
	expect(line.command).toBe("session.list");
	expect(line.msg).toBe("dispatch session.list ok");
	expect(line.ok).toBe(true);
});
