/**
 * Dev-only `PERCH_THEME` seam. One pure decision (parse, refuse, default) and one
 * generated boot script, written before the window loads so `data-theme` is set
 * before first paint. Built bundles refuse the env entirely and never write.
 */
import { accentBootScript, resolveAccent } from "./accent-seam.ts";
import { builtBundleMarker } from "./bundle.ts";
import type { Accent } from "./protocol.ts";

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

/**
 * One blocking classic script: both attributes are set while the head parses, before CSS
 * paints. `frame` is the dev-only boot-frame probe spec (`<delay>|<path>`); it travels in
 * the same script so a page can arm a capture before the app module mounts, and a bundle
 * keeps the inert stub with no marker at all.
 */
export function themeBootScript(theme: Theme, accent?: Accent, frame?: string): string {
	const themeLine = `document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)});\n`;
	const frameLine = frame
		? `document.documentElement.setAttribute("data-boot-frame", ${JSON.stringify(frame)});\n`
		: "";
	return themeLine + (accent ? accentBootScript(accent) : "") + frameLine;
}

export type ThemeWrite = (path: string, contents: string) => void;
export type ThemeNote = (level: "info" | "warn", line: string) => void;
export type ThemeBootOptions = {
	env?: string;
	bundleMarker?: string;
	stored?: string;
	/** The accent seam rides in the same blocking script, so first paint sees both. */
	accentEnv?: string;
	storedAccent?: string;
	/** Dev-only boot-frame spec, written with the same blocking script. */
	frame?: string;
	path: string;
	write: ThemeWrite;
	note: ThemeNote;
	execPath?: string;
};

export type ThemeBootResult = ThemeDecision & {
	applied?: Theme;
	accent?: Accent;
	appliedAccent?: Accent;
	accentRefusal?: string;
};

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
	const accentDecision = resolveAccent({
		env: options.accentEnv,
		stored: options.storedAccent,
		bundleMarker: marker,
	});
	if (accentDecision.refusal) options.note("warn", `accent seam refused: ${accentDecision.refusal}`);
	const appliedAccent = accentDecision.applied;
	options.write(options.path, themeBootScript(applied, appliedAccent, options.frame));
	options.note("info", `theme boot ${applied} (${decision.theme ? "env" : "stored"})`);
	if (appliedAccent)
		options.note(
			"info",
			`accent boot ${appliedAccent} (${accentDecision.accent ? "env" : "stored"})`,
		);
	return {
		...decision,
		applied,
		...(accentDecision.accent ? { accent: accentDecision.accent } : {}),
		...(appliedAccent ? { appliedAccent } : {}),
		...(accentDecision.refusal ? { accentRefusal: accentDecision.refusal } : {}),
	};
}
