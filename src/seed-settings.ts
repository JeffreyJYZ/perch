/**
 * Dev-only seeding for the two data-bearing settings lists. `PERCH_SEED_SETTINGS=<name>`
 * merges one committed fixture fragment into settings.json at boot, the same path
 * `seedModels` uses. The fragment holds plain `mcpServers` / `providers` values, the
 * shapes the store already reads, never a seed-only format. A built bundle refuses
 * before touching disk.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "./agent/mcp/config.ts";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { validateServers } from "./store/mcp-servers.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./store/paths.ts";
import { providerList, type Provider } from "./store/settings-providers.ts";

export const SEED_SETTINGS_ENV = "PERCH_SEED_SETTINGS";

export type SettingsSeedResult = {
	mcpServers?: McpServerConfig[];
	providers?: Provider[];
	reason?: string;
};

/**
 * Seed both lists from one fixture. The store's own validators decide what is
 * valid, so a fragment the app would reject cannot land in settings.json. An
 * existing file is merged, never replaced: other boot seeds keep their fields.
 */
export function seedSettings(options: {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	say?: (line: string) => void;
} = {}): SettingsSeedResult {
	const { value, bundleMarker, say = (line: string) => log.info(line) } = options;
	if (!value) return {};
	const refuse = (reason: string): SettingsSeedResult => {
		say(`settings seed refused: ${reason}`);
		return { reason };
	};
	if (bundleMarker) return refuse(`${SEED_SETTINGS_ENV} is dev-only; built bundle refused`);
	const FIXTURE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
	if (!FIXTURE.test(value)) return refuse(`${SEED_SETTINGS_ENV} needs a fixture name, got "${value}"`);

	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.settings.json`);
	if (!fileExists(source)) return refuse(`no settings fixture named "${value}"`);

	let parsed: { mcpServers?: unknown; providers?: unknown; activeProvider?: unknown };
	try {
		parsed = JSON.parse(readFileSync(source, "utf8")) as typeof parsed;
	} catch {
		return refuse(`settings fixture "${value}" has no readable JSON`);
	}

	let servers: McpServerConfig[];
	let providers: Provider[];
	try {
		servers = validateServers(parsed.mcpServers);
		providers = providerList(parsed.providers);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return refuse(`settings fixture "${value}" has invalid lists: ${message}`);
	}
	if (servers.length === 0 || providers.length === 0)
		return refuse(`settings fixture "${value}" needs MCP servers and providers`);
	const active = providers.some((p) => p.name === parsed.activeProvider)
		? (parsed.activeProvider as string)
		: providers[0]!.name;

	let current: Record<string, unknown> = {};
	try {
		const existing: unknown = JSON.parse(readFileSync(settingsPath(), "utf8"));
		if (existing !== null && typeof existing === "object" && !Array.isArray(existing))
			current = existing as Record<string, unknown>;
	} catch {
		// A missing or broken file becomes the seeded fragment.
	}
	current.mcpServers = servers;
	current.providers = providers;
	current.activeProvider = active;
	writeJsonAtomic(settingsPath(), current);

	say(`settings seed: wrote ${servers.length} MCP servers and ${providers.length} providers from ${value}`);
	return { mcpServers: servers, providers };
}

/** The one boot call site: env reads and the bundle guard live here, not in main. */
export function parkSeedSettings(): SettingsSeedResult {
	return seedSettings({
		value: process.env[SEED_SETTINGS_ENV],
		bundleMarker: builtBundleMarker(),
	});
}
