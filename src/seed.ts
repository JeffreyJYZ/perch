/**
 * Dev-only transcript seeding. `PERCH_SEED_SESSION=<name>` copies one committed
 * fixture into the real session store at boot and parks the same `session.select`
 * the rail uses, so a screenshot needs no model call. The fixture is a normal
 * `<id>.meta.json` + `<id>.jsonl` pair, the format the store already reads,
 * never a second, seed-only shape. A built bundle refuses before touching disk.
 */
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import {
	fileExists,
	sessionLogPath,
	sessionMetaPath,
	sessionsDir,
	settingsPath,
	writeJsonAtomic,
} from "./store/paths.ts";
import { push } from "./ui-state.ts";
import { snippetsPath, type Snippet } from "./store/snippets.ts";
import type { ModelInfo } from "./protocol.ts";

export const SEED_ENV = "PERCH_SEED_SESSION";
/** The page's own opener: it claims the boot restore and calls `session.open`. */
export const SEED_ACTION = "session.select";

export const SEED_MODELS_ENV = "PERCH_SEED_MODELS";
export type ModelSeedResult = { models?: ModelInfo[]; reason?: string };


const FIXTURE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SESSION_ID = /^\d{8}-\d{6}-\d+$/;

export type SeedResult = { id?: string; created?: boolean; reason?: string };

export type SeedOptions = {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	enqueue?: (action: string, args?: Record<string, unknown>) => unknown;
	say?: (line: string) => void;
};

/**
 * Seed one named fixture. Every refusal returns a `reason` before any write, so
 * a bad name or a built bundle cannot leave a partial session behind. Re-seeding
 * an existing id reuses it: one fixture makes exactly one session, ever.
 */
export function seedSession(options: SeedOptions = {}): SeedResult {
	const {
		value,
		bundleMarker,
		enqueue = push,
		say = (line: string) => log.info(line),
	} = options;
	if (!value) return {};
	const refuse = (reason: string): SeedResult => {
		say(`transcript seed refused: ${reason}`);
		return { reason };
	};
	if (bundleMarker)
		return refuse(`${SEED_ENV} is dev-only; built bundle refused`);
	if (!FIXTURE_NAME.test(value))
		return refuse(`${SEED_ENV} needs a fixture name, got "${value}"`);

	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const metaSource = join(dir, `${value}.meta.json`);
	const logSource = join(dir, `${value}.jsonl`);
	if (!fileExists(metaSource) || !fileExists(logSource))
		return refuse(`no transcript fixture named "${value}"`);

	let meta: { id?: unknown };
	try {
		meta = JSON.parse(readFileSync(metaSource, "utf8")) as { id?: unknown };
	} catch {
		return refuse(`transcript fixture "${value}" has no readable meta`);
	}
	const id = meta?.id;
	if (typeof id !== "string" || !SESSION_ID.test(id))
		return refuse(`transcript fixture "${value}" has no valid session id`);

	mkdirSync(sessionsDir(), { recursive: true });
	const metaTarget = sessionMetaPath(id);
	const created = !fileExists(metaTarget);
	if (created) {
		copyFileSync(metaSource, metaTarget);
		copyFileSync(logSource, sessionLogPath(id));
	}
	say(`transcript seed: ${created ? "wrote" : "reused"} ${id} from ${value}`);
	enqueue(SEED_ACTION, { id });
	return { id, created };
}

let seededModels: ModelInfo[] | null = null;

/** Read the seeded catalogue, if any. Used by the `model.list` command. */
export function seededModelList(): ModelInfo[] | null {
	return seededModels;
}

/**
 * Seed a small fake model catalogue for captures. The fixture is a JSON file
 * (`<name>.models.json`) holding `{ models, enabledModels? }`. A built bundle
 * refuses before touching disk, same as `SEED_ENV`. When `enabledModels` is
 * present it is written into settings.json so the rows render with saved state.
 */
export function seedModels(options: {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	say?: (line: string) => void;
	enabledModels?: string[] | null;
} = {}): ModelSeedResult {
	const {
		value,
		bundleMarker,
		say = (line: string) => log.info(line),
	} = options;
	if (!value) return {};
	const refuse = (reason: string): ModelSeedResult => {
		say(`model seed refused: ${reason}`);
		return { reason };
	};
	if (bundleMarker) return refuse(`${SEED_MODELS_ENV} is dev-only; built bundle refused`);
	const FIXTURE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
	if (!FIXTURE.test(value)) return refuse(`${SEED_MODELS_ENV} needs a fixture name, got "${value}"`);

	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.models.json`);
	if (!fileExists(source)) return refuse(`no model fixture named "${value}"`);

	let parsed: { models?: unknown; enabledModels?: unknown };
	try {
		parsed = JSON.parse(readFileSync(source, "utf8")) as { models?: unknown; enabledModels?: unknown };
	} catch {
		return refuse(`model fixture "${value}" has no readable JSON`);
	}
	if (!Array.isArray(parsed?.models)) return refuse(`model fixture "${value}" has no models array`);
	const models: ModelInfo[] = [];
	for (const entry of parsed.models) {
		if (!entry || typeof entry !== "object") continue;
		const id = (entry as { id?: unknown }).id;
		if (typeof id !== "string" || !id) continue;
		const name = (entry as { name?: unknown }).name;
		models.push({ id, name: typeof name === "string" && name ? name : id });
	}
	if (models.length === 0) return refuse(`model fixture "${value}" has no valid models`);

	const enabled =
		options.enabledModels !== undefined
			? options.enabledModels
			: Array.isArray(parsed.enabledModels)
				? (parsed.enabledModels as unknown[]).filter((x): x is string => typeof x === "string")
				: undefined;

	if (enabled !== undefined) {
		let current: Record<string, unknown> = {};
		try {
			current = JSON.parse(readFileSync(settingsPath(), "utf8")) as Record<string, unknown>;
		} catch {
			current = {};
		}
		current.enabledModels = enabled;
		writeJsonAtomic(settingsPath(), current);
	}

	seededModels = models;
	say(`model seed: wrote ${models.length} models from ${value}`);
	return { models };
}

/** The one boot call site. */
export function parkSeedModels(): ModelSeedResult {
	return seedModels({
		value: process.env[SEED_MODELS_ENV],
		bundleMarker: builtBundleMarker(),
	});
}

/** The one boot call site: env reads and the bundle guard live here, not in main. */
export function parkSeedSession(): SeedResult {
	return seedSession({
		value: process.env[SEED_ENV],
		bundleMarker: builtBundleMarker(),
	});
}
