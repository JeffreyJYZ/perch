/**
 * Finds the git program once per process. A crust-launched backend can inherit a PATH with no
 * `/usr/bin`, and a Finder launch gets a minimal one, so a bare `"git"` is not enough: scan PATH,
 * then the known install locations, and cache whatever was found. No shell is ever spawned.
 */
import { accessSync, constants } from "node:fs";
import { delimiter, join } from "node:path";

/** One sentence a caller can show when this machine has no git at all. */
export const GIT_MISSING =
	"git is unavailable: no executable git was found on PATH or in /usr/bin, /opt/homebrew/bin or /usr/local/bin";

/** Checked after PATH, in order, so a thin PATH still reaches a normal install. */
export const GIT_FALLBACKS = ["/usr/bin/git", "/opt/homebrew/bin/git", "/usr/local/bin/git"] as const;

export type Exists = (path: string) => boolean;

/** True when `path` names an executable file; never asks a shell. */
export function executable(path: string): boolean {
	try {
		accessSync(path, constants.X_OK);
		return true;
	} catch {
		return false;
	}
}

function named(dir: string): string {
	return join(dir, process.platform === "win32" ? "git.exe" : "git");
}

export interface ResolveOptions {
	/** A PATH string to scan; defaults to `process.env.PATH`. */
	path?: string;
	/** Locations tried after PATH; defaults to {@link GIT_FALLBACKS}. */
	fallbacks?: readonly string[];
	/** The "is this an executable git" predicate; tests inject their own. */
	exists?: Exists;
}

/** The absolute git path, or null when nothing executable was found. */
export function resolveGit(options: ResolveOptions = {}): string | null {
	const exists = options.exists ?? executable;
	const path = options.path ?? process.env.PATH ?? "";
	for (const dir of path.split(delimiter)) {
		if (!dir) continue;
		const file = named(dir);
		if (exists(file)) return file;
	}
	for (const file of options.fallbacks ?? GIT_FALLBACKS) {
		if (exists(file)) return file;
	}
	return null;
}

let cached: string | null | undefined;

/** The resolved path, computed on first use so every git call in this process agrees. */
export function gitBinary(): string | null {
	if (cached === undefined) cached = resolveGit();
	return cached;
}

/** Drop the cache so the next call resolves against the environment again. */
export function resetGitBinary(): void {
	cached = undefined;
}

/**
 * Pin the answer without touching the filesystem: a path, or null for "no git here". Tests use
 * this to model a machine that has never installed git; production code never calls it.
 */
export function pinGitBinary(path: string | null): void {
	cached = path;
}
