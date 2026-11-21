// The settings.save allowlist is the page's only write path. Prove provider fields
// cross it unchanged and settings.get returns the legacy-safe shape.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { McpHost } from "./agent/mcp/host.ts";
import { auth, capture } from "./agent/provider/testing.ts";
import { registerCommands } from "./rpc.ts";
import { resetDataDir, setDataDir, settingsPath } from "./store/paths.ts";
import { resetKeychain, setKeychain, type KeychainDriver } from "./store/keychain.ts";

type Handler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

let data: string;
let commands: Map<string, Handler>;
let secrets: Map<string, string>;

const driver: KeychainDriver = {
	get(_service, account) {
		return secrets.has(account)
			? { found: true, secret: secrets.get(account) }
			: { found: false };
	},
	set(_service, account, secret) { secrets.set(account, secret); },
	delete(_service, account) { secrets.delete(account); },
};

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpc-providers-"));
	setDataDir(data);
	secrets = new Map();
	setKeychain(driver);
	commands = new Map();
	const app = {
		command(name: string, handler: Handler) { commands.set(name, handler); },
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
	rmSync(data, { recursive: true, force: true });
});

const save = async (args: Record<string, unknown>) =>
	(await commands.get("settings.save")?.(args)) as Record<string, unknown>;

test("settings.save carries a provider list and active name through the store", async () => {
	const providers = [
		{ name: "Default", baseUrl: "https://saved.test/v1" },
		{ name: "Work", baseUrl: "https://work.test/v1" },
	];
	const view = await save({ providers, activeProvider: "Work" });
	expect(view.providers).toEqual(providers);
	expect(view.activeProvider).toBe("Work");
	expect(view.hasList).toBe(true);
	const stored = JSON.parse(readFileSync(settingsPath(), "utf8"));
	expect(stored.providers).toEqual(providers);
	expect(stored.activeProvider).toBe("Work");
});

test("settings.get on a legacy file reads as one provider named Default", async () => {
	writeFileSync(settingsPath(), JSON.stringify({ baseUrl: "https://legacy.test/v1", model: "m", theme: "dark" }));
	const view = (await commands.get("settings.get")?.({})) as Record<string, unknown>;
	expect(view.providers).toEqual([{ name: "Default", baseUrl: "https://legacy.test/v1" }]);
	expect(view.activeProvider).toBe("Default");
	expect(view.hasList).toBe(false);
});

test("the last provider cannot be removed through settings.save", async () => {
	await expect(save({ providers: [] })).rejects.toThrow("providers needs at least one provider");
});

test("model.list checks the active provider with its own URL and key", async () => {
	const work = { name: "Work", baseUrl: "https://work.test/v1" };
	await save({ providers: [{ name: "Default", baseUrl: "https://saved.test/v1" }, work], activeProvider: "Work" });
	secrets.set("apiKey:Work", "sk-work");
	const fake = capture();
	const realFetch = globalThis.fetch;
	fake.install(async () => Response.json({ data: [{ id: "m", name: "Model" }] }));
	try {
		const models = await commands.get("model.list")?.({});
		expect(models).toEqual([{ id: "m", name: "Model" }]);
		expect(fake.calls[0].url).toBe("https://work.test/v1/models");
		expect(auth(fake.calls[0].init).authorization).toBe("Bearer sk-work");
	} finally {
		fake.restore(realFetch);
	}
});
