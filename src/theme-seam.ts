/**
 * Dev-only `PERCH_THEME` seam. One pure decision (parse, refuse, default) and one
 * generated boot script, written before the window loads so `data-theme` is set
 * before first paint. Built bundles refuse the env entirely and never write.
 */
import { builtBundleMarker } from "./bundle.ts";

export const THEME_ENV = "PERCH_THEME";
export type Theme = "light" | "dark";
export type ThemeDecision = { theme?: Theme; refusal?: string };

/** Strict parse: only the two literal names; anything else is refused with a reason. */
export function themeFromEnv(value: string | undefined, bundleMarker?: string): ThemeDecision {
	if (bundleMarker)
		return { refusal: `${THEME_ENV} is dev-only; a built bundle keeps the stored preference` };
	if (value === undefined) return {};
	if (value !== "light" && value !== "dark")
		return { refusal: `${THEME_ENV} must be light or dark, got ${JSON.stringify(value)}` };
	return { theme: value };
}

/** One blocking classic script: the attribute is set while the head parses, before CSS paints. */
export function themeBootScript(theme: Theme): string {
	return `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)});\n`;
}

export type ThemeWrite = (path: string, contents: string) => void;
export type ThemeNote = (level: "info" | "warn", line: string) => void;
export type ThemeBootOptions = {
	env?: string;
	bundleMarker?: string;
	stored?: string;
	path: string;
	write: ThemeWrite;
	note: ThemeNote;
	execPath?: string;
};

export type ThemeBootResult = ThemeDecision & { applied?: Theme };

/**
 * Resolve once and write the boot script. No override falls back to the stored
 * preference; a missing or malformed stored value falls back to dark, the same
 * default `settings.read()` publishes. Injections keep every branch testable.
 */
export function installThemeBoot(options: ThemeBootOptions): ThemeBootResult {
	const marker = options.bundleMarker ?? builtBundleMarker(options.execPath);
	const decision = themeFromEnv(options.env, marker);
	if (decision.refusal) {
		options.note("warn", `theme seam refused: ${decision.refusal}`);
		return decision;
	}
	const stored = options.stored === "light" || options.stored === "dark" ? options.stored : "dark";
	const applied: Theme = decision.theme ?? stored;
	options.write(options.path, themeBootScript(applied));
	options.note("info", `theme boot ${applied} (${decision.theme ? "env" : "stored"})`);
	return { ...decision, applied };
}
