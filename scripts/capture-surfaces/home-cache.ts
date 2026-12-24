/**
 * Fake-HOME lifecycle for capture runs. Two roots:
 *   - ~/Library/Caches/perch-geometry/<run>   (geometry audit, one dir per run)
 *   - <repo>/.crust/test/<run>                (crust test evidence, one dir per cell)
 *
 * A run creates its HOME, uses it, and must remove it on every exit path. A killed
 * run cannot clean up, so both roots are also pruned at the start of the next run.
 */
import { homedir } from "node:os";
import { readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export const GEOMETRY_STALE_AGE_MS = 60 * 60 * 1000;
export const CRUST_TEST_KEEP = 100;
export const GEOMETRY_CACHE_ROOT = join(homedir(), "Library", "Caches", "perch-geometry");

export function isPidAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

export function parsePid(name: string): number | null {
	const m = /-(\d+)\s*$/.exec(name);
	if (!m) return null;
	const n = Number(m[1]);
	return Number.isInteger(n) && n > 0 ? n : null;
}

export function parseEpoch(name: string): number | null {
	const m = /^(\d+)-/.exec(name);
	if (!m) return null;
	const n = Number(m[1]);
	return Number.isFinite(n) ? n : null;
}

function assertAllowed(root: string, allowedRoot: string): void {
	const r = resolve(root);
	const a = resolve(allowedRoot);
	if (r !== a && !r.startsWith(a + "/")) throw new Error(`refusing path outside cache root: ${root}`);
}

function safeRemove(path: string, root: string): void {
	const p = resolve(path);
	const r = resolve(root);
	if (p !== r && !p.startsWith(r + "/")) throw new Error(`refusing path outside cache root: ${path}`);
	rmSync(p, { recursive: true, force: true });
}

export function removeRunDir(dir: string): void {
	rmSync(dir, { recursive: true, force: true });
}

export type PruneResult = { removed: string[]; kept: string[] };

export function pruneGeometryCache(
	root: string,
	opts: { now?: number; maxAgeMs?: number; isAlive?: (pid: number) => boolean; allowedRoot?: string } = {},
): PruneResult {
	const now = opts.now ?? Date.now();
	const maxAge = opts.maxAgeMs ?? GEOMETRY_STALE_AGE_MS;
	const isAlive = opts.isAlive ?? isPidAlive;
	const allowedRoot = opts.allowedRoot ?? GEOMETRY_CACHE_ROOT;
	assertAllowed(root, allowedRoot);
	const removed: string[] = [];
	const kept: string[] = [];
	let entries: ReturnType<typeof readdirSync>;
	try {
		entries = readdirSync(root, { withFileTypes: true });
	} catch {
		return { removed, kept };
	}
	for (const e of entries) {
		if (!e.isDirectory()) {
			kept.push(e.name);
			continue;
		}
		if (!/^\d+-\d+$/.test(e.name)) {
			kept.push(e.name);
			continue;
		}
		const [epochStr, pidStr] = e.name.split("-");
		const epoch = Number(epochStr);
		const pid = Number(pidStr);
		if (isAlive(pid)) {
			kept.push(e.name);
			continue;
		}
		if (now - epoch > maxAge) {
			safeRemove(join(root, e.name), root);
			removed.push(e.name);
		} else {
			kept.push(e.name);
		}
	}
	return { removed, kept };
}

export function pruneCrustTest(
	root: string,
	opts: { keep?: number; isAlive?: (pid: number) => boolean; allowedRoot?: string } = {},
): PruneResult {
	const keep = opts.keep ?? CRUST_TEST_KEEP;
	const isAlive = opts.isAlive ?? isPidAlive;
	const allowedRoot = opts.allowedRoot ?? join(process.cwd(), ".crust");
	assertAllowed(root, allowedRoot);
	const removed: string[] = [];
	const kept: string[] = [];
	let entries: ReturnType<typeof readdirSync>;
	try {
		entries = readdirSync(root, { withFileTypes: true });
	} catch {
		return { removed, kept };
	}
	const dirs = entries
		.filter((e) => e.isDirectory())
		.map((e) => ({ name: e.name, mtime: statSync(join(root, e.name)).mtimeMs }))
		.sort((a, b) => b.mtime - a.mtime || b.name.localeCompare(a.name));
	for (let i = 0; i < dirs.length; i++) {
		const d = dirs[i]!;
		const pid = parsePid(d.name);
		if (i < keep || (pid !== null && isAlive(pid))) {
			kept.push(d.name);
			continue;
		}
		safeRemove(join(root, d.name), root);
		removed.push(d.name);
	}
	return { removed, kept };
}