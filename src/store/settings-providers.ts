// Provider list + keychain account naming. Pure so read/save and the page agree.
// A settings.json with no `providers` key is a legacy single-provider file: it reads
// as one provider named Default and uses the plain `apiKey` account, exactly as before.

import { KEYCHAIN_ACCOUNT } from "./keychain.ts";

export interface Provider {
	name: string;
	baseUrl: string;
}

export const DEFAULT_PROVIDER_NAME = "Default";
export const PROVIDERS_MAX = 20;

/** The account a named provider uses. Legacy files use KEYCHAIN_ACCOUNT with no suffix. */
export function keyAccount(name: string): string {
	return `${KEYCHAIN_ACCOUNT}:${name}`;
}

/** Drop malformed entries, blanks and repeats; an empty result means "not a list". */
export function providerList(value: unknown): Provider[] {
	if (!Array.isArray(value)) return [];
	const out: Provider[] = [];
	const seen = new Set<string>();
	for (const raw of value) {
		if (raw === null || typeof raw !== "object" || Array.isArray(raw)) continue;
		const item = raw as { name?: unknown; baseUrl?: unknown };
		if (typeof item.name !== "string" || item.name.trim() === "" || seen.has(item.name)) continue;
		if (typeof item.baseUrl !== "string" || item.baseUrl.trim() === "") continue;
		seen.add(item.name);
		out.push({ name: item.name, baseUrl: item.baseUrl });
		if (out.length >= PROVIDERS_MAX) break;
	}
	return out;
}

export interface ProvidersView {
	providers: Provider[];
	activeProvider: string;
	hasList: boolean;
}

/** Legacy file (no valid list) reads as one provider named Default at its baseUrl. */
export function providersView(stored: unknown, active: unknown, baseUrl: string): ProvidersView {
	const normalized = providerList(stored);
	const hasList = normalized.length > 0;
	const providers = hasList ? normalized : [{ name: DEFAULT_PROVIDER_NAME, baseUrl }];
	const known = providers.some((p) => p.name === active);
	return {
		providers,
		activeProvider: known ? (active as string) : providers[0].name,
		hasList,
	};
}

export interface ProviderPatch {
	providers?: unknown;
	activeProvider?: unknown;
}

/** An empty replacement is a Remove of the last provider: refuse before any write. */
export function replaceProviders(value: unknown, baseUrl: string): Provider[] {
	const next = providerList(value);
	if (next.length === 0) throw new Error("providers needs at least one provider");
	return next;
}

export interface ProviderPlan {
	baseUrl: string;
	providers: Provider[];
	activeProvider: string;
	listExists: boolean;
	/** Account the apiKey field is written to. */
	account: string;
	/** Non-empty when a legacy key should be copied into the first provider's account. */
	migrateTo: string;
}

/**
 * Resolve a save patch against the stored file. Presence rules: `providers` replaces the
 * list; `activeProvider` switches it; `baseUrl` edits the active provider. A legacy file
 * stays byte-identical unless a patch actually introduces a list.
 */
export function providerPlan(
	patch: ProviderPatch & { baseUrl?: unknown; apiKey?: unknown },
	currentBaseUrl: string,
	storedProviders: unknown,
	storedActive: unknown,
): ProviderPlan {
	const view = providersView(storedProviders, storedActive, currentBaseUrl);
	let providers = view.providers;
	let activeProvider = view.activeProvider;
	if ("providers" in patch) {
		providers = replaceProviders(patch.providers, currentBaseUrl);
		const wanted = patch.activeProvider;
		activeProvider = providers.some((p) => p.name === wanted)
			? (wanted as string)
			: providers.some((p) => p.name === activeProvider)
				? activeProvider
				: providers[0].name;
	} else if (
		view.hasList &&
		typeof patch.activeProvider === "string" &&
		providers.some((p) => p.name === patch.activeProvider)
	) {
		activeProvider = patch.activeProvider;
	}
	let baseUrl = providers.find((p) => p.name === activeProvider)?.baseUrl ?? currentBaseUrl;
	if (typeof patch.baseUrl === "string") {
		baseUrl = patch.baseUrl;
		providers = providers.map((p) => (p.name === activeProvider ? { ...p, baseUrl } : p));
	}
	const listExists = view.hasList || "providers" in patch;
	const introducing = "providers" in patch && !view.hasList;
	return {
		baseUrl,
		providers,
		activeProvider,
		listExists,
		account: listExists ? keyAccount(activeProvider) : KEYCHAIN_ACCOUNT,
		migrateTo: introducing && typeof patch.apiKey !== "string" ? keyAccount(view.activeProvider) : "",
	};
}
