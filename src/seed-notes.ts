import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { fileExists } from "./store/paths.ts";
import { push } from "./ui-state.ts";

export const SEED_NOTES_ENV = "PERCH_SEED_NOTES";
export type NoteSeedResult = { text?: string; reason?: string };

export function seedNotes(options: { value?: string; bundleMarker?: string; fixturesDir?: string; enqueue?: (action: string, args?: Record<string, unknown>) => unknown; say?: (line: string) => void } = {}): NoteSeedResult {
	const { value, bundleMarker, enqueue = push, say = (line: string) => log.info(line) } = options;
	if (!value) return {};
	const refuse = (reason: string): NoteSeedResult => { say(`note seed refused: ${reason}`); return { reason }; };
	if (bundleMarker) return refuse(`${SEED_NOTES_ENV} is dev-only; built bundle refused`);
	const FIXTURE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
	if (!FIXTURE.test(value)) return refuse(`${SEED_NOTES_ENV} needs a fixture name, got "${value}"`);
	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.notes.txt`);
	if (!fileExists(source)) return refuse(`no note fixture named "${value}"`);
	let text = "";
	try { text = readFileSync(source, "utf8"); } catch { return refuse(`note fixture "${value}" unreadable`); }
	text = text.trim();
	if (!text) return refuse(`note fixture "${value}" is empty`);
	enqueue("notes.seed", { text, worktree: process.cwd() });
	say(`note seed: queued ${text.split(/\s+/).filter(Boolean).length} words from ${value}`);
	return { text };
}

export function parkSeedNotes(): NoteSeedResult {
	return seedNotes({ value: process.env[SEED_NOTES_ENV], bundleMarker: builtBundleMarker(), enqueue: push });
}
