/**
 * Verification seam for screen captures. Maps a screen name to ui-state actions so an
 * agent can open an overlay in `crust dev` without synthesizing OS input. NOT a product
 * feature: `seamActions` parks nothing in a built bundle.
 */
import { BUNDLE_PATH, builtBundleMarker } from "./bundle.ts";
import { captureProbe } from "./capture-probe.ts";
import { GEOMETRY_ENV, parkGeometry } from "./geometry-seam.ts";
import { log } from "./log.ts";
import { SECTIONS } from "./screen-sections.ts";
import { push, type Action } from "./ui-state.ts";

// Re-exported so every existing seam keeps one marker source and one import path.
export { BUNDLE_PATH, builtBundleMarker };

/** What `push` wants: an action plus optional args; the mailbox assigns the id. */
export type ScreenAction = Pick<Action, "action" | "args">;

/**
 * Pure mapping: screen name → ui-state actions. Most screens park one action; an
 * overlay that needs a real session parks `session.new` before its open action.
 * `queue` is deliberately skipped; an unknown name parks nothing.
 */
export function screenActions(name: string, worktree: string): ScreenAction[] {
	// Captured sessions get human titles; the run id in the worktree basename is
	// a harness detail and must never leak into a session row.
	const seeded = (title: string): ScreenAction => ({ action: "session.new", args: { worktree, title } });
	// Every settings section rides one table: the same settings.open the rail uses, with
	// the scroll target the Help menu already passes. A name not in the table falls
	// through to the rest of the switch, never to a made-up section id.
	if (Object.hasOwn(SECTIONS, name)) {
		return [{ action: "settings.open", args: { section: SECTIONS[name] } }];
	}
	switch (name) {
		case "session":
			return [seeded("Capture walkthrough")];
		// The welcome surface is a page toggle, not boot state. Parking the home chord's
		// action clears the active session so the surface is reached deterministically.
		case "home":
			return [{ action: "home.toggle" }];
		case "settings":
			return [{ action: "settings.open" }];
		case "palette":
			return [{ action: "palette.open" }];
		case "search-all":
			return [{ action: "sessionSearch.open" }];
		case "shortcuts":
			return [{ action: "shortcuts.open" }];
		case "digest":
			return [{ action: "digest.open" }];
		// Overlays that need a real session: open one in the parked worktree first.
		case "snippets":
			return [
				seeded("Capture walkthrough"),
				{ action: "snippets.open" },
			];
		case "notes":
			return [
				seeded("Capture walkthrough"),
				{ action: "notes.open" },
			];
		case "quick-open":
			return [
				seeded("Capture walkthrough"),
				{ action: "quickOpen.open" },
			];
		case "model":
			return [{ action: "model.pick" }];
		// Dev pick seam: leave the real picker dialog open so the frame shows the chooser.
		case "pick":
			return [{ action: "pick.folder" }];
		case "terminal":
			return [{ action: "terminal.toggle" }];
		case "browser":
			return [{ action: "browser.toggle" }];
		// The View menu's pane, so a capture of `review` shows the opened pane. The second
		// action expands the first file row once the async diff has drawn it; a real user
		// opening the pane from the menu still sees every row collapsed.
		case "review":
			return [{ action: "review.toggle" }, { action: "review.expand" }];
		// Capture seam: pin the transcript to its last row before the frame is taken.
		case "transcript-bottom":
			return [{ action: "transcript.bottom" }];
		// Two new sessions in the parked worktree leave a two-tab strip; the second switch
		// claims the newest stamp, so it is the active tab once both opens resolve.
		case "tabs":
			return [
				seeded("Capture walkthrough"),
				seeded("Second captured session"),
			];
		case "light":
			return [{ action: "settings.save", args: { theme: "light" } }];
		case "dark":
			return [{ action: "settings.save", args: { theme: "dark" } }];
		case "keyboard":
			// Walkthrough seam: a usable model so the composer is a real tab stop.
			return [{ action: "settings.save", args: { model: "walk/model" } }];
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
	const probe = captureProbe(path, execPath, process.env.PERCH_CAPTURE_READY,
		Number(process.env.PERCH_CAPTURE_READY_MS ?? 0));
	if (!probe) return;
	timers.setTimeout(() => enqueue("capture", probe), delay);
}

/**
 * Arm the capture-on-idle seam: one dev-only action carrying the path, same bundle guard as
 * `parkCapture`. The page remembers the path and fires on the first idle after a real running
 * turn, so no fixed delay can race a thinking turn or a focus-throttled window.
 */
export function parkCaptureOnIdle(
	path: string | undefined,
	enqueue: (action: string, args?: Record<string, unknown>) => unknown = push,
	execPath: string = process.execPath,
): void {
	const probe = captureProbe(path, execPath, process.env.PERCH_CAPTURE_READY,
		Number(process.env.PERCH_CAPTURE_READY_MS ?? 0));
	if (!probe) return;
	enqueue("capture.on.idle", probe);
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

/**
 * Every dev verification seam from one boot call site. Each park keeps its own bundle guard,
 * so none of them can arm in a built app; the env reads live here, not in the bootstrap.
 */
export function parkDevSeams(): void {
	parkScreen(process.env.PERCH_SCREEN, process.cwd());
	parkCapture(process.env.PERCH_CAPTURE, undefined, Number(process.env.PERCH_CAPTURE_MS ?? 1500));
	parkCaptureOnIdle(process.env.PERCH_CAPTURE_ON_IDLE);
	parkPrompt(process.env.PERCH_PROMPT);
	// The dump runs after the same draw the capture waits for, never before it.
	parkGeometry(
		process.env[GEOMETRY_ENV],
		undefined,
		Number(process.env.PERCH_GEOMETRY_MS ?? process.env.PERCH_CAPTURE_MS ?? 1500),
	);
	if (process.env.PERCH_CAPTURE) log.info("capture parked", { path: process.env.PERCH_CAPTURE });
	if (process.env.PERCH_CAPTURE_ON_IDLE)
		log.info("capture on idle armed", { path: process.env.PERCH_CAPTURE_ON_IDLE });
}
