// The provider key lives in crust's `keychain`, never in settings.json and never
// in an event. The driver is injectable so tests use a fake and touch no OS store.

import { keychainPlugin } from "crust/plugin";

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
		const result = keychainPlugin.commands.get({ service, account }) as GetResult | WriteResult;
		if (result.ok === true && "found" in result && result.found) {
			return { found: true, secret: (result as GetResult).secret };
		}
		return { found: false };
	},
	set(service, account, secret) {
		const result = keychainPlugin.commands.set({ service, account, secret }) as WriteResult;
		if (result.ok !== true) throw new Error(result.message ?? "keychain.set refused the write");
	},
	delete(service, account) {
		const result = keychainPlugin.commands.delete({ service, account }) as WriteResult;
		if (result.ok !== true) throw new Error(result.message ?? "keychain.delete refused");
	},
};

export function keychain(): KeychainDriver {
	return injected ?? crustDriver;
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
export function applyKey(patch: { apiKey?: string }, account: string, note: (text: string) => void): void {
	if (typeof patch.apiKey !== "string") return;
	try {
		if (patch.apiKey.length > 0) keychain().set(KEYCHAIN_SERVICE, account, patch.apiKey);
		else keychain().delete(KEYCHAIN_SERVICE, account);
	} catch {
		note("the API key could not be stored in the keychain");
	}
}

/** Copy a legacy key into the first provider's account when a list first appears. */
export function copyLegacyKey(target: string, note: (text: string) => void): void {
	if (!target) return;
	try {
		const legacy = keychain().get(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
		if (!legacy.found || typeof legacy.secret !== "string") return;
		if (keychain().get(KEYCHAIN_SERVICE, target).found) return;
		keychain().set(KEYCHAIN_SERVICE, target, legacy.secret);
	} catch {
		note("the legacy API key could not be migrated");
	}
}
