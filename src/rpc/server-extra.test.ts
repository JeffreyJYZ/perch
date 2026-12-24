import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serverFile, writeServerFile } from "../server/token.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { serverCommands } from "./server-extra.ts";

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-server-cmd-"));
	setDataDir(dir);
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("status is off when no server file exists", () => {
	expect(serverCommands["server.status"]({})).toEqual({ ok: true, enabled: false });
});

test("status from a temp file exposes the URL and path, never the token", () => {
	writeServerFile("secret-token", 4317, dir);
	const answer = serverCommands["server.status"]({}) as Record<string, unknown>;
	expect(answer).toEqual({
		ok: true,
		enabled: true,
		url: "http://127.0.0.1:4317",
		tokenPath: join(dir, "server.json"),
	});
	expect("token" in answer).toBe(false);
});

test("the 0600 token file is read only by server.token", () => {
	writeServerFile("secret-token", 4317, dir);
	expect(statSync(serverFile(dir)).mode & 0o777).toBe(0o600);
	expect(serverCommands["server.token"]({})).toEqual({ ok: true, token: "secret-token" });
});

test("server.token refuses with the server sentence when the file is absent", () => {
	expect(() => serverCommands["server.token"]({})).toThrow("the server is not running");
});
