/**
 * Dev-only transcript seeding. `PERCH_SEED_SESSION=<name>` writes one committed
 * fixture into the real session store at boot, resolving its clock against the
 * boot, and parks the same `session.select` the rail uses, so a screenshot needs
 * no model call. The fixture is a normal
 * `<id>.meta.json` + `<id>.jsonl` pair, the format the store already reads,
 * never a second, seed-only shape. A built bundle refuses before touching disk.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { seedAt, seedOffset } from "./seed-time.ts";
import {
	fileExists,
	sessionLogPath,
	sessionMetaPath,
	sessionsDir,
	writeJsonAtomic,
} from "./store/paths.ts";
import { push } from "./ui-state.ts";

// The model catalogue is a separate seed; re-exported so rpc.ts keeps one home.
export {
	SEED_MODELS_ENV,
	type ModelSeedResult,
	seededModelList,
	seedModels,
	parkSeedModels,
} from "./seed-models.ts";

export const SEED_ENV = "PERCH_SEED_SESSION";
/** The page's own opener: it claims the boot restore and calls `session.open`. */
export const SEED_ACTION = "session.select";

const FIXTURE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SESSION_ID = /^\d{8}-\d{6}-\d+$/;

export type SeedResult = { id?: string; created?: boolean; reason?: string };

export type SeedOptions = {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	/** Injectable clock for offline tests; boots use the real one. */
	now?: number;
	enqueue?: (action: string, args?: Record<string, unknown>) => unknown;
	say?: (line: string) => void;
};

/**
 * Seed one named fixture. Every refusal returns a `reason` before any write, so
 * a bad name or a built bundle cannot leave a partial session behind. Re-seeding
 * an existing id reuses it: one fixture makes exactly one session, ever.
 *
 * The fixture stores an `atOffsetMs`, never an epoch. Both meta times and every
 * log event are resolved against the seed's clock, so a fixture committed months
 * ago still lands inside the digest window and reads as a recent session.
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

	const now = options.now ?? Date.now();
	let meta: Record<string, unknown>;
	try {
		meta = JSON.parse(readFileSync(metaSource, "utf8")) as Record<string, unknown>;
	} catch {
		return refuse(`transcript fixture "${value}" has no readable meta`);
	}
	const id = meta?.id;
	if (typeof id !== "string" || !SESSION_ID.test(id))
		return refuse(`transcript fixture "${value}" has no valid session id`);
	const metaOffset = seedOffset(meta.atOffsetMs);
	if (metaOffset === undefined)
		return refuse(`transcript fixture "${value}" has no usable atOffsetMs`);

	let rawLog: string;
	try {
		rawLog = readFileSync(logSource, "utf8");
	} catch {
		return refuse(`transcript fixture "${value}" has no readable log`);
	}
	const lines: string[] = [];
	for (const line of rawLog.split("\n")) {
		if (!line.trim()) continue;
		try {
			const event = JSON.parse(line) as Record<string, unknown>;
			const offset = seedOffset(event.atOffsetMs);
			if (offset === undefined)
				return refuse(`transcript fixture "${value}" has an event without a clock`);
			event.at = seedAt(now, offset);
			delete event.atOffsetMs;
			lines.push(JSON.stringify(event));
		} catch {
			return refuse(`transcript fixture "${value}" has an unreadable event`);
		}
	}

	mkdirSync(sessionsDir(), { recursive: true });
	const metaTarget = sessionMetaPath(id);
	const created = !fileExists(metaTarget);
	if (created) {
		const at = seedAt(now, metaOffset);
		delete meta.atOffsetMs;
		writeJsonAtomic(metaTarget, { ...meta, createdAt: at, updatedAt: at });
		writeFileSync(sessionLogPath(id), `${lines.join("\n")}\n`, "utf8");
	}
	say(`transcript seed: ${created ? "wrote" : "reused"} ${id} from ${value}`);
	enqueue(SEED_ACTION, { id });
	return { id, created };
}

/** The one boot call site: env reads and the bundle guard live here, not in main. */
export function parkSeedSession(): SeedResult {
	return seedSession({
		value: process.env[SEED_ENV],
		bundleMarker: builtBundleMarker(),
	});
}
