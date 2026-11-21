// URL/body construction and the `/models` listing parser.

import { statedVision, type ModelInfo, type ModelVariant } from "../../protocol";
import { ProviderError } from "./retry";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined =>
	typeof v === "number" && v > 0 ? v : undefined;
/** Prices arrive as decimal strings on OpenRouter; zero is a stated price, not a missing one. */
const price = (v: unknown): number | undefined => {
	const n = typeof v === "number" || typeof v === "string" ? Number(v) : Number.NaN;
	return Number.isFinite(n) && n >= 0 ? n : undefined;
};

function rootUrl(base: string): string {
	let root = base.trim();
	while (root.endsWith("/")) root = root.slice(0, -1);
	const suffix = "/chat/completions";
	if (root.endsWith(suffix)) root = root.slice(0, -suffix.length);
	while (root.endsWith("/")) root = root.slice(0, -1);
	return root;
}

export function chatUrl(base: string): string {
	return `${rootUrl(base)}/chat/completions`;
}

export function modelsUrl(base: string): string {
	return `${rootUrl(base)}/models`;
}

/** `openrouter.ai` and its subdomains only; a lookalike like `openrouter.ai.evil.test` is not one. */
export function isOpenRouter(baseUrl: string): boolean {
	try {
		const host = new URL(baseUrl).hostname.toLowerCase();
		return host === "openrouter.ai" || host.endsWith(".openrouter.ai");
	} catch {
		return false;
	}
}

export interface BodyOptions {
	baseUrl?: string;
	variant?: ModelVariant;
}

export function requestBody(
	model: string,
	messages: unknown[],
	tools: unknown[],
	options: BodyOptions = {},
): string {
	const body: Obj = {
		model,
		messages,
		stream: true,
		stream_options: { include_usage: true },
	};
	if (tools.length) body.tools = tools;
	// No variant leaves the body byte-identical to the pre-variant shape. Only OpenRouter
	// documents the field, and a strict provider can 400 an unknown key.
	if (options.variant && isOpenRouter(options.baseUrl ?? "")) {
		body.reasoning = { effort: options.variant };
	}
	return JSON.stringify(body);
}

/** Parse `data[]` and/or `models[]` into sorted, deduplicated `ModelInfo[]`. */
export function parseModels(body: string): ModelInfo[] {
	let json: unknown;
	try {
		json = JSON.parse(body);
	} catch {
		throw new ProviderError("model list is not JSON");
	}
	if (!isObj(json)) throw new ProviderError("model list is not an object");
	const raw = [
		...(Array.isArray(json.data) ? json.data : []),
		...(Array.isArray(json.models) ? json.models : []),
	];
	const found = new Map<string, ModelInfo>();
	for (const entry of raw) {
		if (!isObj(entry)) continue;
		const id = (str(entry.id) ?? str(entry.name) ?? "").trim();
		if (!id) continue;
		let context = num(entry.context_length) ?? num(entry.context_window);
		if (!context && isObj(entry.top_provider)) {
			context = num(entry.top_provider.context_length);
		}
		const name = str(entry.name) ?? id;
		const rawPrice = isObj(entry.pricing) ? entry.pricing : undefined;
		const stated =
			rawPrice && (price(rawPrice.prompt) !== undefined || price(rawPrice.completion) !== undefined)
				? { prompt: price(rawPrice.prompt), completion: price(rawPrice.completion) }
				: undefined;
		const prev = found.get(id);
		const vision = prev?.vision ?? statedVision(entry);
		found.set(id, {
			id,
			name: prev?.name ?? name,
			context: prev?.context ?? context,
			pricing: prev?.pricing ?? stated,
			...(vision === undefined ? {} : { vision }),
		});
	}
	return [...found.values()].sort((a, b) => a.id.localeCompare(b.id));
}
