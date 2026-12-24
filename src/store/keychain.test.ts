// Keychain fallback tests: injected fake drivers, temp data dir, no OS keychain,
// no network. The "secret" values are obviously fake and live only in a temp dir.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	configureLogger,
	flushLogger,
	loggerPaths,
	resetLogger,
} from "@/logging";
import { keyFilePath, removeKeyFile, writeKeyFile } from "./key-file.ts";
import {
	applyKey,
	KEYCHAIN_ACCOUNT,
	KEYCHAIN_SERVICE,
	type KeychainDriver,
	keychain,
	keyStored,
	resetKeychain,
	setKeychain,
} from "./keychain.ts";
import { resetDataDir, setDataDir, settingsPath } from "./paths.ts";
import { read, save } from "./settings.ts";

const ACCOUNT = KEYCHAIN_ACCOUNT;
const SECRET = "sk-wave68-fake-do-not-log-3f91";
const CAUSE = "OSStatus -25293 (errSecAuthFailed)";

let dir: string;
let secrets: Map<string, string>;
let notes: string[];

function fake(overrides: Partial<KeychainDriver> = {}): KeychainDriver {
	return {
		get(_service, account) {
			const secret = secrets.get(account);
			return secret === undefined
				? { found: false }
				: { found: true, secret };
		},
		set(_service, account, secret) {
			secrets.set(account, secret);
		},
		delete(_service, account) {
			secrets.delete(account);
		},
		...overrides,
	};
}

/** A driver whose platform write always refuses with a named cause. */
function refusingSet(): KeychainDriver {
	return fake({
		set: () => {
			throw new Error(CAUSE);
		},
	});
}

function logText(): string {
	return readFileSync(loggerPaths().file, "utf8");
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-keychain-test-"));
	setDataDir(dir);
	secrets = new Map();
	notes = [];
	configureLogger({ root: dir, level: "debug" });
});

afterEach(async () => {
	await flushLogger();
	resetLogger();
	resetKeychain();
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("a throwing set stores the 0600 file and reports the fallback in one note", () => {
	setKeychain(refusingSet());
	applyKey({ apiKey: SECRET }, ACCOUNT, (text) => notes.push(text));

	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain(CAUSE);
	expect(notes[0]).toContain("0600 file fallback");
	expect(secrets.has(ACCOUNT)).toBe(false);
	const file = keyFilePath(ACCOUNT);
	expect(readFileSync(file, "utf8")).toBe(SECRET);
	expect(statSync(file).mode & 0o777).toBe(0o600);
});

test("a later read finds the fallback even though the keychain has no item", () => {
	setKeychain(
		fake({
			set: () => {
				throw new Error(CAUSE);
			},
			get: () => {
				throw new Error("keychain unavailable");
			},
		}),
	);
	applyKey({ apiKey: SECRET }, ACCOUNT, () => {});

	expect(keyStored(ACCOUNT)).toBe(true);
	const stored = keychain().get(KEYCHAIN_SERVICE, ACCOUNT);
	expect(stored.found).toBe(true);
	expect(stored.secret).toBe(SECRET);
	expect(secrets.has(ACCOUNT)).toBe(false);
});

test("a working driver removes a stale fallback on a successful write", () => {
	writeKeyFile(ACCOUNT, "sk-wave68-stale-fake");
	setKeychain(fake());
	applyKey({ apiKey: SECRET }, ACCOUNT, (text) => notes.push(text));

	expect(notes).toHaveLength(0);
	expect(secrets.get(ACCOUNT)).toBe(SECRET);
	expect(() => statSync(keyFilePath(ACCOUNT))).toThrow();
	// The read now comes from the platform driver, not the removed file.
	expect(keychain().get(KEYCHAIN_SERVICE, ACCOUNT).secret).toBe(SECRET);
});

test("an empty patch deletes from both places", () => {
	setKeychain(fake());
	secrets.set(ACCOUNT, SECRET);
	writeKeyFile(ACCOUNT, SECRET);

	applyKey({ apiKey: "" }, ACCOUNT, (text) => notes.push(text));

	expect(notes).toHaveLength(0);
	expect(secrets.has(ACCOUNT)).toBe(false);
	expect(() => statSync(keyFilePath(ACCOUNT))).toThrow();
});

test("an empty patch removes the file even when the driver refuses the delete", () => {
	setKeychain(
		fake({
			delete: () => {
				throw new Error("keychain delete denied");
			},
		}),
	);
	writeKeyFile(ACCOUNT, SECRET);

	applyKey({ apiKey: "" }, ACCOUNT, (text) => notes.push(text));

	expect(() => statSync(keyFilePath(ACCOUNT))).toThrow();
	expect(notes.some((text) => text.includes("keychain delete denied"))).toBe(
		true,
	);
});

test("an absent key field leaves both places alone", () => {
	writeKeyFile(ACCOUNT, SECRET);
	secrets.set(ACCOUNT, SECRET);
	setKeychain(fake());

	applyKey({}, ACCOUNT, (text) => notes.push(text));

	expect(notes).toHaveLength(0);
	expect(readFileSync(keyFilePath(ACCOUNT), "utf8")).toBe(SECRET);
	expect(secrets.get(ACCOUNT)).toBe(SECRET);
});

test("the warning names the driver message but never the secret", async () => {
	setKeychain(refusingSet());
	applyKey({ apiKey: SECRET }, ACCOUNT, () => {});
	await flushLogger();

	const text = logText();
	expect(text).toContain(CAUSE);
	expect(text).not.toContain(SECRET);
});

test("settings.save reports the key as stored without writing it to settings.json", () => {
	setKeychain(refusingSet());
	const saved = save({ baseUrl: "https://x.test/v1", apiKey: SECRET });

	expect(saved.keyStored).toBe(true);
	const file = readFileSync(settingsPath(), "utf8");
	expect(file).not.toContain(SECRET);
	expect(read().keyStored).toBe(true);
	removeKeyFile(ACCOUNT);
	expect(keyStored(ACCOUNT)).toBe(false);
});
