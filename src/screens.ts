/**
 * Verification seam for screen captures. Maps a screen name to ui-state actions so an
 * agent can open an overlay in `crust dev` without synthesizing OS input. NOT a product
 * feature: `seamActions` parks nothing in a built bundle.
 */
import { push, type Action } from "./ui-state.ts";

/** What `push` wants: an action plus optional args; the mailbox assigns the id. */
export type ScreenAction = Pick<Action, "action" | "args">;

/** A built crust bundle's executable sits under `<App>.app/Contents/MacOS/`; dev's bun path does not. */
export const BUNDLE_PATH = ".app/Contents/MacOS/";

/**
 * Return the marker when this process is a built bundle, `undefined` in dev.
 * Injectable so the guard is testable without launching anything.
 */
export function builtBundleMarker(execPath: string = process.execPath): string | undefined {
	return execPath.includes(BUNDLE_PATH) ? BUNDLE_PATH : undefined;
}

/**
 * Pure mapping: screen name → ui-state actions. One screen, one parked action.
 * `queue` is deliberately skipped; an unknown name parks nothing.
 */
export function screenActions(name: string, worktree: string): ScreenAction[] {
	switch (name) {
		case "session":
			return [{ action: "session.new", args: { worktree } }];
		case "settings":
			return [{ action: "settings.open" }];
		// Section captures: the same settings.open the rail uses, with the scroll target the
		// Help menu already passes. Sections are `section-<name>` in the pane.
		case "appearance":
			return [{ action: "settings.open", args: { section: "appearance" } }];
		case "extensions":
			return [{ action: "settings.open", args: { section: "skills" } }];
		case "about":
			return [{ action: "settings.open", args: { section: "about" } }];
		case "palette":
			return [{ action: "palette.open" }];
		case "model":
			return [{ action: "model.pick" }];
		case "terminal":
			return [{ action: "terminal.toggle" }];
		case "browser":
			return [{ action: "browser.toggle" }];
		case "light":
			return [{ action: "settings.save", args: { theme: "light" } }];
		case "dark":
			return [{ action: "settings.save", args: { theme: "dark" } }];
		case "queue":
			// Queue has no parked action yet; leaving it out is intentional, not an oversight.
			return [];
		default:
			return [];
	}
}

/**
 * Dev-only entry. A built bundle carries a marker and refuses outright, so this seam
 * can never act in a shipped app. `main.ts` passes `builtBundleMarker()` for the third arg.
 */
export function seamActions(
	name: string | undefined,
	worktree: string,
	bundleMarker?: string,
): ScreenAction[] {
	if (!name || bundleMarker) return [];
	return screenActions(name, worktree);
}

/** The dev-only call site: park the screen's actions once on the page mailbox. */
export function parkScreen(
	name: string | undefined,
	worktree: string,
	enqueue: (action: string, args?: Record<string, unknown>) => unknown = push,
): void {
	for (const item of seamActions(name, worktree, builtBundleMarker())) {
		enqueue(item.action, item.args);
	}
}

/**
 * Park one capture after the screen has had time to open. The page draws its own webview
 * (`window.capture`) and writes the PNG through `fs.writeBinary`, so no OS input is involved
 * and neither focus nor stacking matters. Same bundle guard as `parkScreen`.
 */
export function parkCapture(
	path: string | undefined,
	enqueue: (action: string, args?: Record<string, unknown>) => unknown = push,
	delay = 1500,
	timers: { setTimeout: typeof setTimeout } = globalThis,
	execPath: string = process.execPath,
): void {
	if (!path || builtBundleMarker(execPath)) return;
	timers.setTimeout(() => enqueue("capture", { path }), delay);
}

/**
 * Park one prompt after the session has opened, so a real turn can stream while the window is
 * behind another app. Dev-only, same bundle guard; the page's own `prompt.send` action is the
 * one the composer uses, so this starts nothing a person could not.
 */
export function parkPrompt(
	text: string | undefined,
	enqueue: (action: string, args?: Record<string, unknown>) => unknown = push,
	delay = 2500,
	timers: { setTimeout: typeof setTimeout } = globalThis,
	execPath: string = process.execPath,
): void {
	if (!text || builtBundleMarker(execPath)) return;
	timers.setTimeout(() => enqueue("prompt.send", { text }), delay);
}
