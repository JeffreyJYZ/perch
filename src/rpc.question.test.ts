import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { currentQuestions } from "./agent/question.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import * as sessions from "./store/session.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

let data: string;
let commands: Map<string, Handler>;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-question-rpc-"));
	setDataDir(data);
	commands = new Map();
	const app = {
		command(name: string, handler: Handler) {
			commands.set(name, handler);
		},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
	registerCommands({ app, mcp });
});

afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

test("question.answer needs a pending question for an unknown id", async () => {
	let message = "";
	try {
		await commands.get("question.answer")!({ id: "missing", answer: "x" });
	} catch (error) {
		message = error instanceof Error ? error.message : String(error);
	}
	expect(message).toBe("question.answer needs a pending question");
});

test("question.answer resolves the answer the ask tool awaits", async () => {
	const hub = currentQuestions();
	if (!hub) throw new Error("no question hub");
	const id = sessions.create(data, "question rpc").id;
	const pending = hub.ask(id, { text: "Pick", options: ["a", "b"] });
	const poll = (await commands.get("poll")!({ id, cursor: 0 })) as {
		events: { type: string; question?: { id: string } }[];
	};
	const question = poll.events.find((event) => event.type === "question")?.question;
	if (!question) throw new Error("no question event");
	expect(await commands.get("question.answer")!({ id: question.id, answer: "b" })).toBe(true);
	expect(await pending).toBe("b");
});
