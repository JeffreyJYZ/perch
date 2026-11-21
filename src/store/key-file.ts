// Fallback secret store for ad-hoc builds whose platform keychain refuses a write.
// One small file per account under the data dir, mode 0600, replaced atomically.
// The secret itself never goes to settings.json, an event, or a log line.

import {
	chmodSync,
	existsSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { getDataDir } from "./paths.ts";

const MODE = 0o600;

/** Provider names can carry slashes and colons; keep the file inside the data dir. */
function fileName(account: string): string {
	return `secret-${account.replace(/[^A-Za-z0-9._-]/g, "_")}`;
}

/** Path of one account's fallback file, derived only from the account name. */
export function keyFilePath(account: string): string {
	return join(getDataDir(), fileName(account));
}

/** The fallback secret, or undefined when absent, empty, or unreadable. */
export function readKeyFile(account: string): string | undefined {
	try {
		const text = readFileSync(keyFilePath(account), "utf8");
		return text.length > 0 ? text : undefined;
	} catch {
		return undefined;
	}
}

/** True when a fallback file exists, whatever its content. */
export function hasKeyFile(account: string): boolean {
	return existsSync(keyFilePath(account));
}

/** Whole-file replace through a same-dir temp file, then pinned to 0600. */
export function writeKeyFile(account: string, secret: string): void {
	const path = keyFilePath(account);
	mkdirSync(dirname(path), { recursive: true });
	const tmp = `${path}.${process.pid}.tmp`;
	try {
		writeFileSync(tmp, secret, { encoding: "utf8", mode: MODE });
		chmodSync(tmp, MODE);
		renameSync(tmp, path);
		chmodSync(path, MODE);
	} finally {
		// A rename removes tmp; a crash before it leaves a same-mode temp to sweep.
		try {
			rmSync(tmp, { force: true });
		} catch {
			// Cleanup is best effort; the primary write already reported its outcome.
		}
	}
}

/** Drop a stale fallback after a successful keychain write or an explicit delete. */
export function removeKeyFile(account: string): void {
	try {
		rmSync(keyFilePath(account), { force: true });
	} catch {
		// Nothing to remove, or a read-only file: the keychain remains authoritative.
	}
}
