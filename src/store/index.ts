// Store barrel. `configure` is the one seam boot and tests use to point every
// store module at a data dir, a keychain driver and note sinks.

import { setKeychain, type KeychainDriver } from "./keychain.ts";
import { setDataDir } from "./paths.ts";
import { setSettingsNote } from "./settings.ts";

export * from "./keychain.ts";
export * from "./paths.ts";
export * from "./replay.ts";
export * from "./session-files.ts";
export * from "./session.ts";
export * from "./settings.ts";

export interface StoreOptions {
	dataDir: string;
	keychain?: KeychainDriver;
	note?: (text: string) => void;
}

export function configure(options: StoreOptions): void {
	setDataDir(options.dataDir);
	if (options.keychain) setKeychain(options.keychain);
	if (options.note) setSettingsNote(options.note);
}
