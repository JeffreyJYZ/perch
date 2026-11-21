// The provider key lives in crust's `keychain`, never in settings.json and never
// in an event. When the platform refuses a write, applyKey keeps a 0600 file and
// says why. The driver is injectable so tests use a fake and touch no OS store.

import { keychainPlugin } from "crust/plugin";
import { log } from "../log.ts";
import { readKeyFile, removeKeyFile, writeKeyFile } from "./key-file.ts";

export const KEYCHAIN_SERVICE = "app.crust.perch-crust";
export const KEYCHAIN_ACCOUNT = "apiKey";

/** The three calls the store makes, matching keychain.set/get/delete. */
export interface KeychainDriver {
	get(service: string, account: string): { found: boolean; secret?: string };
	set(service: string, account: string, secret: string): void;
	delete(service: string, account: string): void;
}

let injected: KeychainDriver | undefined;

type GetResult = { ok: true; found: boolean; secret?: string };
type WriteResult = { ok: boolean; message?: string };

/** The shipped driver delegates to the crust plugin's own command handlers. */
const crustDriver: KeychainDriver = {
	get(service, account) {
		const result = keychainPlugin.commands.get({ service, account }) as
			| GetResult
			| WriteResult;
		if (result.ok === true && "found" in result && result.found) {
			return { found: true, secret: (result as GetResult).secret };
		}
		return { found: false };
	},
	set(service, account, secret) {
		const result = keychainPlugin.commands.set({
			service,
			account,
			secret,
		}) as WriteResult;
		if (result.ok !== true)
			throw new Error(result.message ?? "keychain.set refused the write");
	},
	delete(service, account) {
		const result = keychainPlugin.commands.delete({
			service,
			account,
		}) as WriteResult;
		if (result.ok !== true)
			throw new Error(result.message ?? "keychain.delete refused");
	},
};

/** The raw platform driver. No file logic lives here, so tests stay off the OS store. */
function platform(): KeychainDriver {
	return injected ?? crustDriver;
}

function sentence(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** Log the cause by name only; the secret is never a field or part of the message. */
function warnWithCause(label: string, error: unknown): string {
	const message = sentence(error);
	log.warn(`${label}: ${message}`);
	return message;
}

/**
 * What the rest of the app sees. Reads fall back to the 0600 file when the
 * keychain has no item; a successful write clears a stale file. Fallback writes
 * stay in applyKey, which owns the explanation for why they happened.
 */
const effective: KeychainDriver = {
	get(service, account) {
		try {
			const stored = platform().get(service, account);
			if (stored.found) return stored;
		} catch {
			// An unavailable keychain is the case the file fallback exists for.
		}
		const secret = readKeyFile(account);
		return secret === undefined
			? { found: false }
			: { found: true, secret };
	},
	set(service, account, secret) {
		platform().set(service, account, secret);
		removeKeyFile(account);
	},
	delete(service, account) {
		platform().delete(service, account);
		removeKeyFile(account);
	},
};

export function keychain(): KeychainDriver {
	return effective;
}

/** Tests inject a fake; the real app injects a driver bound to the mounted plugin. */
export function setKeychain(driver: KeychainDriver): void {
	injected = driver;
}

export function resetKeychain(): void {
	injected = undefined;
}

/** Read whether a key is stored without ever returning the secret. */
export function keyStored(account: string = KEYCHAIN_ACCOUNT): boolean {
	try {
		return keychain().get(KEYCHAIN_SERVICE, account).found;
	} catch {
		return false;
	}
}

/** Apply a save's key field to one account. Absent leaves it alone; "" deletes. */
export function applyKey(
	patch: { apiKey?: string },
	account: string,
	note: (text: string) => void,
): void {
	if (typeof patch.apiKey !== "string") return;
	if (patch.apiKey.length === 0) {
		try {
			keychain().delete(KEYCHAIN_SERVICE, account);
		} catch (error) {
			const message = warnWithCause("keychain delete refused", error);
			note(`the keychain refused the delete: ${message}`);
		}
		// The file goes even when the platform delete refused: "" means delete both.
		removeKeyFile(account);
		return;
	}
	const secret = patch.apiKey;
	try {
		keychain().set(KEYCHAIN_SERVICE, account, secret);
	} catch (error) {
		const message = warnWithCause("keychain refused the write", error);
		try {
			writeKeyFile(account, secret);
		} catch (fileError) {
			const reason = warnWithCause("fallback key file failed", fileError);
			note(
				`the keychain refused the write: ${message}; no fallback stored: ${reason}`,
			);
			return;
		}
		note(
			`the keychain refused the write: ${message}; stored a 0600 file fallback instead`,
		);
	}
}

/** Copy a legacy key into the first provider's account when a list first appears. */
export function copyLegacyKey(
	target: string,
	note: (text: string) => void,
): void {
	if (!target) return;
	try {
		const legacy = keychain().get(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
		if (!legacy.found || typeof legacy.secret !== "string") return;
		if (keychain().get(KEYCHAIN_SERVICE, target).found) return;
		keychain().set(KEYCHAIN_SERVICE, target, legacy.secret);
	} catch (error) {
		const message = warnWithCause("legacy key migration refused", error);
		note(`the legacy API key could not be migrated: ${message}`);
	}
}
