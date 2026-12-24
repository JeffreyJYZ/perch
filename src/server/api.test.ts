import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SessionMeta } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { startServer, type ServerHandle } from "./api.ts";
import { serverFile } from "./token.ts";

const TOKEN = "unit-test-token";
const headers = { authorization: `Bearer ${TOKEN}` };

function meta(id: string, worktree: string): SessionMeta {
	return { id, title: id, worktree, model: "", createdAt: 1, updatedAt: 1 };
}

let data: string;
let calls: { name: string; args: Record<string, unknown> }[];
let sessions: SessionMeta[];
let handle: ServerHandle | undefined;

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-server-"));
	setDataDir(data);
	calls = [];
	sessions = [meta("a", "/wt/a"), meta("b", "/wt/b")];
	handle = startServer({
		token: TOKEN,
		dispatch: (name, args = {}) => {
			calls.push({ name, args });
			return { cursor: 5, events: [] };
		},
		list: () => sessions,
	});
});

afterEach(() => {
	handle?.stop();
	handle = undefined;
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

function base(): string {
	return `http://127.0.0.1:${handle?.port}`;
}

test("/health needs no token and answers only ok: true", async () => {
	const res = await fetch(`${base()}/health`);
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ ok: true });
});

test("missing or wrong token is 401 with no detail about what exists", async () => {
	const missing = await fetch(`${base()}/sessions`);
	expect(missing.status).toBe(401);
	expect(Object.keys((await missing.json()) as object)).toEqual(["error"]);
	const wrong = await fetch(`${base()}/sessions/a/events`, {
		headers: { authorization: "Bearer guess" },
	});
	expect(wrong.status).toBe(401);
	expect(Object.keys((await wrong.json()) as object)).toEqual(["error"]);
	// An unknown route is gated before it can say whether the route exists.
	const unknown = await fetch(`${base()}/not-a-route`);
	expect(unknown.status).toBe(401);
});

test("an unknown session is 404 naming the id", async () => {
	const res = await fetch(`${base()}/sessions/nope/events`, { headers });
	expect(res.status).toBe(404);
	expect(await res.json()).toEqual({ error: "session not found", id: "nope" });
});

test("GET /sessions returns the store list, optionally filtered by worktree", async () => {
	const all = await fetch(`${base()}/sessions`, { headers });
	expect(await all.json()).toEqual(sessions);
	const one = await fetch(`${base()}/sessions?worktree=/wt/b`, { headers });
	expect(await one.json()).toEqual([sessions[1]]);
});

test("events forwards since as a cursor to the same poll handler", async () => {
	const res = await fetch(`${base()}/sessions/a/events?since=9`, { headers });
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ cursor: 5, events: [] });
	expect(calls).toEqual([{ name: "poll", args: { id: "a", cursor: 9 } }]);
});

test("a prompt is dispatched through the same command the window calls", async () => {
	const res = await fetch(`${base()}/sessions/a/prompt`, {
		method: "POST",
		headers: { ...headers, "content-type": "application/json" },
		body: JSON.stringify({ text: "hello", attachments: [{ name: "x.png" }] }),
	});
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ ok: true });
	expect(calls).toEqual([
		{ name: "prompt", args: { id: "a", text: "hello", attachments: [{ name: "x.png" }] } },
	]);
});

test("an empty prompt is refused before it reaches the loop", async () => {
	const res = await fetch(`${base()}/sessions/a/prompt`, {
		method: "POST",
		headers: { ...headers, "content-type": "application/json" },
		body: JSON.stringify({ text: "   " }),
	});
	expect(res.status).toBe(400);
	expect(calls).toHaveLength(0);
});

test("cancel is dispatched for a known session only", async () => {
	const ok = await fetch(`${base()}/sessions/b/cancel`, { method: "POST", headers });
	expect(ok.status).toBe(200);
	expect(calls).toEqual([{ name: "cancel", args: { id: "b" } }]);
	const bad = await fetch(`${base()}/sessions/zzz/cancel`, { method: "POST", headers });
	expect(bad.status).toBe(404);
});

test("the token file is 0600 and is removed on stop", () => {
	const path = serverFile(data);
	expect(existsSync(path)).toBe(true);
	expect(statSync(path).mode & 0o777).toBe(0o600);
	handle?.stop();
	handle = undefined;
	expect(existsSync(path)).toBe(false);
});

test("a bind failure is one note and returns no handle", () => {
	const notes: string[] = [];
	const failed = startServer({
		token: TOKEN,
		dispatch: () => undefined,
		list: () => sessions,
		hostname: "no-such-host.invalid",
		note: (line) => notes.push(line),
	});
	expect(failed).toBeUndefined();
	expect(notes).toHaveLength(1);
});
