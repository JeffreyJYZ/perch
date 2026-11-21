/** Check and turns use the active provider's own key; the caller's key is the fallback. */
import type { Wire } from "../agent/provider.ts";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, keychain } from "../store/keychain.ts";
import * as settings from "../store/settings.ts";

export function defaultWire(fallback: () => string): () => Wire {
	return () => {
		const current = settings.read();
		if (!current.baseUrl) throw new Error("provider base URL is not set");
		const account = current.hasList ? settings.keyAccount(current.activeProvider) : KEYCHAIN_ACCOUNT;
		let key = "";
		try {
			const stored = keychain().get(KEYCHAIN_SERVICE, account);
			if (stored.found && typeof stored.secret === "string") key = stored.secret;
		} catch {
			// A missing keychain leaves the caller's key in place.
		}
		if (!key) key = fallback();
		if (!key) throw new Error("provider key is not set");
		return {
			baseUrl: current.baseUrl,
			apiKey: key,
			model: current.model,
			...(current.variant ? { variant: current.variant } : {}),
		};
	};
}
