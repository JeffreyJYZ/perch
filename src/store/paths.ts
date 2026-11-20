// Where the store puts its files. Everything is under one data dir so a test can
// inject a temp dir and a fresh app can default to the OS application-support root.

import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const APP_ID = "app.crust.perch-crust";

let dataDir: string | undefined;

/** Point every store module at a directory. Tests inject a temp dir; boot calls once. */
export function setDataDir(dir: string): void {
	dataDir = dir;
}

/** Return the injected dir, else the macOS-shaped app data root crust itself uses. */
export function getDataDir(): string {
	return dataDir ?? join(homedir(), "Library", "Application Support", APP_ID);
}

/** Drop the override (used by tests to restore isolation between cases). */
export function resetDataDir(): void {
	dataDir = undefined;
}

export function sessionsDir(): string {
	return join(getDataDir(), "sessions");
}

export function sessionMetaPath(id: string): string {
	return join(sessionsDir(), `${id}.meta.json`);
}

export function sessionLogPath(id: string): string {
	return join(sessionsDir(), `${id}.jsonl`);
}

export function settingsPath(): string {
	return join(getDataDir(), "settings.json");
}

/**
 * Whole-file replace through a temporary file in the same directory. A crash
 * leaves either the old file or the new one, never a half-written settings file.
 */
export function writeJsonAtomic(path: string, value: unknown): void {
	mkdirSync(dirname(path), { recursive: true });
	const tmp = `${path}.${process.pid}.tmp`;
	writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
	renameSync(tmp, path);
}

/** True when a path exists (kept local so session code reads in one place). */
export function fileExists(path: string): boolean {
	return existsSync(path);
}
