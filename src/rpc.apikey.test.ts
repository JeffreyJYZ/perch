/** The Clear key edge: an absent apiKey leaves the secret, an empty one erases it. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { registerCommands } from "./rpc.ts";
import {
	KEYCHAIN_ACCOUNT,
	KEYCHAIN_SERVICE,
	resetDataDir,
	resetKeychain,
	setDataDir,
	setKeychain,
} from "./store/index.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;
const key = `${KEYCHAIN_SERVICE}:${KEYCHAIN_ACCOUNT}`;
let dir: string;
let secrets: Map<string, string>;
let commands: Map<string, Handler>;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-apikey-"));
	setDataDir(dir);
	secrets = new Map();
	setKeychain({
		get(service, account) {
			const id = `${service}:${account}`;
			return secrets.has(id) ? { found: true, secret: secrets.get(id) } : { found: false };
		},
		set(service, account, secret) {
			secrets.set(`${service}:${account}`, secret);
		},
		delete(service, account) {
			secrets.delete(`${service}:${account}`);
		},
	});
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
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

const save = (args: Record<string, unknown>): Record<string, unknown> =>
	commands.get("settings.save")?.(args) as Record<string, unknown>;

test("settings.save leaves a stored key alone when apiKey is absent", () => {
	save({ apiKey: "sk-one" });
	expect(secrets.get(key)).toBe("sk-one");
	save({ theme: "light" });
	expect(secrets.get(key)).toBe("sk-one");
});

test("settings.save with an empty apiKey clears the stored key", () => {
	save({ apiKey: "sk-one" });
	const view = save({ apiKey: "" });
	expect(secrets.has(key)).toBe(false);
	expect(view.keyStored).toBe(false);
});
