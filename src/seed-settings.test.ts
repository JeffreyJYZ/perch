import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readMcpServers } from "./agent/mcp/config.ts";
import { seedSettings } from "./seed-settings.ts";
import { resetDataDir, setDataDir, settingsPath } from "./store/paths.ts";
import { providerList, providersView } from "./store/settings-providers.ts";

const FIXTURES = join(import.meta.dir, "fixtures");

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-seed-settings-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function stored(): Record<string, unknown> {
	return JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;
}

test("seedSettings writes both lists the store reads back", () => {
	const result = seedSettings({ value: "lists", fixturesDir: FIXTURES, say: () => {} });
	expect(result.mcpServers).toHaveLength(2);
	expect(result.providers).toHaveLength(2);
	const raw = stored();
	expect(readMcpServers()).toEqual(result.mcpServers!);
	expect(readMcpServers().map((server) => server.name)).toEqual(["filesystem", "fetch"]);
	expect(readMcpServers().find((server) => server.name === "fetch")?.enabled).toBe(false);
	const view = providersView(raw.providers, raw.activeProvider, "");
	expect(view.hasList).toBe(true);
	expect(view.providers.map((provider) => provider.name)).toEqual(["Default", "Work"]);
	expect(view.activeProvider).toBe("Default");
});

test("seedSettings merges with settings another boot seed already wrote", () => {
	writeFileSync(settingsPath(), `${JSON.stringify({ model: "keep/me", enabledModels: ["a"] })}`);
	seedSettings({ value: "lists", fixturesDir: FIXTURES, say: () => {} });
	const raw = stored();
	expect(raw.model).toBe("keep/me");
	expect(raw.enabledModels).toEqual(["a"]);
	expect(providerList(raw.providers)).toHaveLength(2);
});

test("seedSettings refuses before any write on bundle, bad name, missing fixture or no value", () => {
	expect(
		seedSettings({ value: "lists", bundleMarker: "built", fixturesDir: FIXTURES, say: () => {} }).reason,
	).toContain("dev-only");
	expect(seedSettings({ value: "../lists", fixturesDir: FIXTURES, say: () => {} }).reason).toContain(
		"fixture name",
	);
	expect(seedSettings({ value: "absent", fixturesDir: FIXTURES, say: () => {} }).reason).toContain(
		"no settings fixture",
	);
	expect(seedSettings({ fixturesDir: FIXTURES, say: () => {} })).toEqual({});
	expect(existsSync(settingsPath())).toBe(false);
});

test("seedSettings refuses a fragment the store validators reject", () => {
	writeFileSync(
		join(dir, "bad.settings.json"),
		`${JSON.stringify({ mcpServers: [{ name: "no-command", transport: "stdio" }], providers: [] })}`,
	);
	const result = seedSettings({ value: "bad", fixturesDir: dir, say: () => {} });
	expect(result.reason).toContain("invalid lists");
	expect(existsSync(settingsPath())).toBe(false);
});
