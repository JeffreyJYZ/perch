/**
 * Dev-only `PERCH_ACCENT` seam, shaped like `PERCH_THEME`: one strict parse, one
 * generated boot line, and a refusal that writes nothing. A built bundle keeps the
 * inert stub; the stored accent is applied by the appearance pane on every load.
 */
import { builtBundleMarker } from "./bundle.ts";
import { ACCENTS, type Accent } from "./protocol.ts";

export const ACCENT_ENV = "PERCH_ACCENT";
export type AccentDecision = { accent?: Accent; refusal?: string };

/** Only the five literal names; "system" and everything else is refused with a reason. */
export function accentFromEnv(value: string | undefined, bundleMarker?: string): AccentDecision {
	if (bundleMarker)
		return { refusal: `${ACCENT_ENV} is dev-only; a built bundle keeps the stored preference` };
	if (value === undefined) return {};
	if (!ACCENTS.includes(value as Accent))
		return { refusal: `${ACCENT_ENV} must be ${ACCENTS.join(", ")}, got ${JSON.stringify(value)}` };
	return { accent: value as Accent };
}

/** One blocking classic-script line: the attribute is set while the head parses. */
export function accentBootScript(accent: Accent): string {
	return `document.documentElement.setAttribute("data-accent", ${JSON.stringify(accent)});\n`;
}

export type AccentBootOptions = {
	env?: string;
	stored?: string;
	bundleMarker?: string;
};
export type AccentBootResult = AccentDecision & { applied?: Accent };

/** The env wins; a missing or malformed stored choice leaves the CSS default (green) alone. */
export function resolveAccent(options: AccentBootOptions = {}): AccentBootResult {
	const decision = accentFromEnv(options.env, options.bundleMarker);
	if (decision.refusal) return decision;
	const stored = ACCENTS.includes(options.stored as Accent) ? (options.stored as Accent) : undefined;
	const applied = decision.accent ?? stored;
	return applied ? { ...decision, applied } : { ...decision };
}
