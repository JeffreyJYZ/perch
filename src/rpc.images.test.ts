import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { capture, sse } from "./agent/provider/testing.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, sessionLogPath, setDataDir, settingsPath } from "./store/paths.ts";
import { setKeychain, resetKeychain } from "./store/keychain.ts";
import * as sessions from "./store/session.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

const MODEL = "acme/vision";
const B64 = "QUJDREVGR0g=";
const DONE = "[DONE]";
const attachment = { name: "shot.png", mediaType: "image/png", bytes: B64 };

let data: string;
let worktree: string;
let commands: Map<string, Handler>;
let fake: ReturnType<typeof capture>;
const realFetch = globalThis.fetch;

function git(...args: string[]): void {
	const run = Bun.spawnSync(["git", ...args], { cwd: worktree, stdout: "ignore", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
}

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-imagedata-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-imagewt-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	writeFileSync(join(worktree, "file.txt"), "base\n");
	git("add", "file.txt");
	git("commit", "-qm", "base");
	setDataDir(data);
	setKeychain({ get: () => ({ found: false }), set() {}, delete() {} });
	writeFileSync(
		settingsPath(),
		JSON.stringify({ baseUrl: "https://api.test/v1", model: MODEL, theme: "dark" }),
	);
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
	const mcp = { reconcile: async () => {}, close() {}, specs: () => [] } as unknown as McpHost;
	registerCommands({ app, mcp, apiKey: () => "k" });
	fake = capture();
});

afterEach(() => {
	fake.restore(realFetch);
	resetKeychain();
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
	rmSync(worktree, { recursive: true, force: true });
});

function notesOf(log: string): string {
	return log
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line) as { type: string; text?: string })
		.filter((event) => event.type === "note")
		.map((event) => event.text ?? "")
		.join("\n");
}

function provider(vision: boolean): void {
	fake.install(async (url) => {
		if (url.endsWith("/models")) return Response.json({ data: [{ id: MODEL, vision }] });
		return sse([DONE]);
	});
}

async function prompt(args: Record<string, unknown>): Promise<string> {
	const meta = sessions.create(worktree, "images");
	expect(await commands.get("prompt")?.({ id: meta.id, ...args })).toBe(true);
	for (let i = 0; i < 200; i++) {
		const poll = (await commands.get("poll")?.({ id: meta.id, cursor: 0 })) as {
			events: { type: string; turn?: string }[];
		};
		if (poll.events.some((event) => event.type === "status" && event.turn === "idle")) return meta.id;
		await Bun.sleep(5);
	}
	throw new Error("turn did not finish");
}

test("captured chat body carries the image_url bytes; the log keeps a count, never the payload", async () => {
	provider(true);
	const id = await prompt({ text: "look", attachments: [attachment] });
	const chat = fake.calls.filter((call) => call.url.endsWith("/chat/completions"));
	expect(chat).toHaveLength(1);
	const body = JSON.parse(String(chat[0]!.init?.body));
	expect(body.messages.at(-1).content).toEqual([
		{ type: "text", text: "look" },
		{ type: "image_url", image_url: { url: `data:image/png;base64,${B64}` } },
	]);
	const log = readFileSync(sessionLogPath(id), "utf8");
	expect(notesOf(log)).toContain('"name":"shot.png"');
	expect(notesOf(log)).toContain('"bytes":8');
	expect(log).not.toContain(B64);
	expect(log).not.toContain("data:image");
});

test("no stated vision sends no chat request and records the refusal", async () => {
	provider(false);
	const id = await prompt({ text: "look", attachments: [attachment] });
	expect(fake.calls.filter((call) => call.url.endsWith("/chat/completions"))).toHaveLength(0);
	const log = readFileSync(sessionLogPath(id), "utf8");
	expect(notesOf(log)).toContain('"acme/vision" does not state it');
	expect(log).not.toContain(B64);
});

test("prompt refuses a bad attachment before the turn, with no request", async () => {
	provider(true);
	const meta = sessions.create(worktree, "bad");
	let error: unknown;
	try {
		await commands.get("prompt")?.({
			id: meta.id,
			text: "",
			attachments: [{ name: "x.svg", mediaType: "image/svg+xml", bytes: B64 }],
		});
	} catch (caught) {
		error = caught;
	}
	expect((error as Error).message).toBe(
		'attachment "x.svg": unsupported media type "image/svg+xml"',
	);
	expect(fake.calls).toHaveLength(0);
});
