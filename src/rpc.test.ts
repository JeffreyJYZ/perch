import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import type { Item } from "./protocol.ts";
import { COMMANDS } from "./protocol.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import * as sessions from "./store/session.ts";
import * as unread from "./store/unread.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

let data: string;
let worktree: string;
let commands: Map<string, Handler>;

function git(...args: string[]): void {
	const run = Bun.spawnSync(["git", ...args], { cwd: worktree, stdout: "ignore", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
}

function sessionWith(items: Item[]): string {
	const meta = sessions.create(worktree, "rpc diff");
	for (const item of items) {
		sessions.append(meta.id, { seq: 0, at: 0, type: "item", item });
	}
	return meta.id;
}

const finishedTurn = (target: string): Item[] => [
	{ kind: "assistant", text: "previous ending" },
	{ kind: "tool", id: "t1", name: "write", status: "ok", output: "{}", target },
	{ kind: "assistant", text: "last ending" },
];

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpcdata-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-rpcwt-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	writeFileSync(join(worktree, "file.txt"), "old\n");
	git("add", "file.txt");
	git("commit", "-qm", "base");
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
	rmSync(worktree, { recursive: true, force: true });
});

const call = async (args: Record<string, unknown>): Promise<Record<string, unknown>> =>
	(await commands.get("diff")?.(args)) as Record<string, unknown>;

/** The durable edge: a name added to COMMANDS without a handler fails this immediately. */
test("every command the page may call has a registered handler", () => {
	expect(COMMANDS).toContain("schedule");
	for (const name of COMMANDS) {
		expect(commands.has(name), `${name} is in COMMANDS but has no handler`).toBe(true);
	}
});

test("session.new never titles itself with a path or run id", async () => {
	const made = (await commands.get("session.new")?.({ worktree })) as { title: string };
	expect([made.title, ((await commands.get("session.new")?.({ worktree, title: "Capture walkthrough" })) as { title: string }).title]).toEqual(["New session", "Capture walkthrough"]);
	expect(made.title).not.toMatch(/capture-\d|^[0-9]{10}-/);
});

test("registers diff as a page command", () => {
	expect(COMMANDS).toContain("diff");
	expect(commands.has("diff")).toBe(true);
});

test("diff needs an id and says when the last turn wrote nothing", async () => {
	expect(await call({})).toEqual({ ok: false, reason: "diff needs a session id" });
	const empty = sessionWith([]);
	expect(await call({ id: empty })).toEqual({
		ok: false,
		reason: "the last finished turn wrote no files",
	});
});

test("answers with the exact file/diff shape for the last turn's writes", async () => {
	const id = sessionWith(finishedTurn("file.txt"));
	writeFileSync(join(worktree, "file.txt"), "new\n");
	const got = await call({ id });
	expect(got.ok).toBe(true);
	expect(got.truncated).toBeUndefined();
	const files = got.files as { path: string; diff: string }[];
	expect(files).toHaveLength(1);
	expect(files[0]?.path).toBe("file.txt");
	expect(files[0]?.diff).toContain("-old");
	expect(files[0]?.diff).toContain("+new");
});

test("a path arg narrows to one file and refuses a file outside the turn", async () => {
	const id = sessionWith(finishedTurn("file.txt"));
	writeFileSync(join(worktree, "file.txt"), "new\n");
	writeFileSync(join(worktree, "other.txt"), "other\n");
	const one = await call({ id, path: "file.txt" });
	expect(one.ok).toBe(true);
	expect((one.files as { path: string }[])[0]?.path).toBe("file.txt");
	expect(await call({ id, path: "other.txt" })).toEqual({
		ok: false,
		reason: 'path "other.txt" was not written in the last finished turn',
	});
	expect(await call({ id, path: "../escape.txt" })).toEqual({
		ok: false,
		reason: 'refusing path "../escape.txt": resolves outside worktree',
	});
});

const save = (args: Record<string, unknown>): Record<string, unknown> =>
	commands.get("settings.save")?.(args) as Record<string, unknown>;
const current = async (): Promise<Record<string, unknown>> =>
	(await commands.get("settings.get")?.({})) as Record<string, unknown>;

test("settings.save passes fontSize through when present and leaves it when absent", async () => {
	await save({ fontSize: 24 });
	expect((await current()).fontSize).toBe(20); // clamped, never a refused save
	await save({ theme: "light" });
	expect((await current()).fontSize).toBe(20);
	await save({ fontSize: "" });
	expect("fontSize" in (await current())).toBe(false); // empty clears
});

test("settings.save validates MCP entries by field and keeps the stored list intact", async () => {
	await save({ mcpServers: [{ name: "alpha", transport: "stdio", command: "npx alpha" }] });
	expect((await current()).mcpServers).toHaveLength(1);
	const cases: [unknown, string][] = [
		[[{ name: "", transport: "stdio", command: "x" }], 'MCP server "name": enter a name.'],
		[
			[
				{ name: "alpha", transport: "stdio", command: "x" },
				{ name: "alpha", transport: "stdio", command: "y" },
			],
			'MCP server "name": duplicate name "alpha".',
		],
		[[{ name: "beta", transport: "stdio" }], 'MCP server "command": a Local server needs a command.'],
		[
			[{ name: "beta", transport: "http", url: "ftp://x" }],
			'MCP server "url": a Remote server needs an http(s) URL.',
		],
	];
	for (const [servers, refusal] of cases) {
		expect(() => save({ mcpServers: servers })).toThrow(refusal);
	}
	expect((await current()).mcpServers).toHaveLength(1);
});

test("settings.save keeps the pane's server flag across unrelated saves", async () => {
	await save({ server: true });
	expect((await current()).server).toBe(true);
	await save({ theme: "light" });
	expect((await current()).server).toBe(true);
	await save({ server: false });
	expect((await current()).server).toBe(false);
});

test("settings.save carries a chord table through to settings.get", async () => {
	await save({ keybinds: { search: "mod+y" } });
	const chords = async () =>
		((await current()).keybinds as { chords: Record<string, string> }).chords;
	expect((await chords()).search).toBe("mod+y");
	await save({ theme: "light" });
	expect((await chords()).search).toBe("mod+y"); // an unrelated save does not drop the binding
});

test("deleting a session removes its key from unread.json", async () => {
	const meta = sessions.create(worktree, "unread delete");
	unread.markSeen(meta.id, 3);
	expect(unread.lastSeen(meta.id)).toBe(3);
	await commands.get("session.delete")?.({ id: meta.id });
	const stored = JSON.parse(readFileSync(unread.unreadPath(), "utf8")) as Record<string, unknown>;
	expect(stored[meta.id]).toBeUndefined();
});

test("settings.save preserves the MCP list on an unrelated save", async () => {
	await save({ mcpServers: [{ name: "alpha", transport: "http", url: "https://x.test/mcp" }] });
	await save({ model: "provider/model" });
	expect((await current()).mcpServers).toEqual([
		{ name: "alpha", transport: "http", url: "https://x.test/mcp" },
	]);
});
