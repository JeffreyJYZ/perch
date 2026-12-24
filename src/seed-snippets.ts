import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { seedAt, seedOffset } from "./seed-time.ts";
import { fileExists } from "./store/paths.ts";
import { snippetsPath, type Snippet } from "./store/snippets.ts";

export const SEED_SNIPPETS_ENV = "PERCH_SEED_SNIPPETS";
export type SnippetSeedResult = { snippets?: Snippet[]; reason?: string };

export function seedSnippets(options: { value?: string; bundleMarker?: string; fixturesDir?: string; now?: number; say?: (line: string) => void } = {}): SnippetSeedResult {
	const { value, bundleMarker, now = Date.now(), say = (line: string) => log.info(line) } = options;
	if (!value) return {};
	const refuse = (reason: string): SnippetSeedResult => { say(`snippet seed refused: ${reason}`); return { reason }; };
	if (bundleMarker) return refuse(`${SEED_SNIPPETS_ENV} is dev-only; built bundle refused`);
	const FIXTURE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
	if (!FIXTURE.test(value)) return refuse(`${SEED_SNIPPETS_ENV} needs a fixture name, got "${value}"`);
	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.snippets.json`);
	if (!fileExists(source)) return refuse(`no snippet fixture named "${value}"`);
	let parsed: unknown;
	try { parsed = JSON.parse(readFileSync(source, "utf8")); } catch { return refuse(`snippet fixture "${value}" has no readable JSON`); }
	if (!Array.isArray(parsed)) return refuse(`snippet fixture "${value}" has no array`);
	const snippets: Snippet[] = [];
	for (const entry of parsed) {
		if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
		const v = entry as Record<string, unknown>;
		if (typeof v.name !== "string" || !v.name) continue;
		if (typeof v.text !== "string" || !v.text) continue;
		const offset = seedOffset(v.atOffsetMs);
		if (offset === undefined) continue;
		snippets.push({ name: v.name, text: v.text, at: seedAt(now, offset) });
	}
	if (snippets.length === 0) return refuse(`snippet fixture "${value}" has no valid snippets`);
	const path = snippetsPath();
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `${JSON.stringify(snippets, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
	chmodSync(path, 0o600);
	say(`snippet seed: wrote ${snippets.length} snippets from ${value}`);
	return { snippets };
}

export function parkSeedSnippets(): SnippetSeedResult {
	return seedSnippets({ value: process.env[SEED_SNIPPETS_ENV], bundleMarker: builtBundleMarker() });
}
