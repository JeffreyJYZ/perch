// Consumer of the backend→page mailbox. One tick reads settings and pending actions together,
// applies only values that changed, and dispatches each action id once. No DOM lookup twice.
// Window rows are the exception: they call crust's plugin directly, since the label and grant
// belong to this document. A refusal is one console line, never a transcript note.
import { scaleOf } from "./theme.js";

export const UI_STATE_MS = 1000;
const SEEN_LIMIT = 128;

/** The Window bar's op → crust window method. Fullscreen is handled separately: it reads state first. */
const WINDOW_METHODS = { minimize: "minimize", maximize: "maximize", close: "close" };

export function mountStateTick({
	ctx,
	invoke,
	applyTheme,
	interval = globalThis.setInterval,
	crust = globalThis.window?.crust,
	warn = (line) => console.warn(line),
}) {
	let appliedScale = null;
	let appliedTheme = null;
	let busy = false;
	let labelPending = null; // resolved once per mount, then reused for every window row
	const seen = new Set();
	const order = [];

	/** Boot already drew these; seed stops the first tick from writing the same values again. */
	function seed(settings) {
		if (!settings) return;
		appliedTheme = settings.theme === "light" ? "light" : "dark";
		appliedScale = scaleOf(settings.fontSize);
	}

	/** One label ask, cached so two rows in one tick share it and later ticks never repeat it. */
	function ownLabel() {
		if (!labelPending) {
			labelPending = Promise.resolve(crust?.invoke("window", "label"))
				// The plugin answers `{ ok, label }`; a bare string is tolerated for older shapes.
				.then((value) =>
					typeof value === "string" ? value : typeof value?.label === "string" ? value.label : "",
				)
				.catch((error) => {
					warn(`window label refused: ${String(error?.message ?? error)}`);
					labelPending = null;
					return "";
				});
		}
		return labelPending;
	}

	async function windowAction(args) {
		if (args?.op === "fullscreen") return fullscreenAction();
		const method = WINDOW_METHODS[args?.op];
		if (!method) return;
		const label = await ownLabel();
		if (!label) return; // a refused label already drew its one line
		try {
			await crust.invoke("window", method, { label });
		} catch (error) {
			warn(`window ${method} refused: ${String(error?.message ?? error)}`);
		}
	}

	/** Toggle Fullscreen reads the current state first, then sets its inverse. Both calls use the
	 *  page's own label; one refusal draws exactly one console line, never a transcript note. */
	async function fullscreenAction() {
		const label = await ownLabel();
		if (!label) return;
		try {
			const current = await crust.invoke("window", "isFullscreen", { label });
			await crust.invoke("window", "setFullscreen", {
				label,
				value: current?.fullscreen !== true,
			});
		} catch (error) {
			warn(`window fullscreen refused: ${String(error?.message ?? error)}`);
		}
	}

	function dispatch(action) {
		if (!action || typeof action.action !== "string") return;
		const id = action.id;
		if (typeof id !== "string" || seen.has(id)) return;
		seen.add(id);
		order.push(id);
		if (order.length > SEEN_LIMIT) seen.delete(order.shift());
		if (action.action === "window") void windowAction(action.args);
		else if (action.action === "capture") void captureAction(action.args);
		else void ctx.command(action.action, action.args ?? {});
	}

	// Dev seam: the app renders its own webview to a PNG and writes it. No OS input, no focus.
	async function captureAction(args) {
		const path = typeof args?.path === "string" ? args.path : "";
		if (!path || typeof crust?.invoke !== "function") {
			warn(`capture skipped: path=${JSON.stringify(path)} crust=${typeof crust?.invoke}`);
			return;
		}
		try {
			const label = await ownLabel();
			if (!label) {
				warn("capture skipped: no window label");
				return;
			}
			const shot = await crust.invoke("window", "capture", { label });
			const png = shot?.png;
			if (typeof png !== "string" || png.length === 0) {
				warn(`capture skipped: no png (${JSON.stringify(Object.keys(shot ?? {}))})`);
				return;
			}
			await crust.invoke("fs", "writeBinary", { path, bytes: { __crustBytes: png } });
			console.warn(`capture wrote ${path} (${png.length} b64 chars)`);
		} catch (error) {
			warn(`capture failed: ${String(error?.message ?? error)}`);
		}
	}

	// A hidden window still asks, just slowly: one quiet call every five seconds keeps the
	// theme, scale and pending actions current while the window is behind another app, at a
	// cost small enough not to matter. A visible window keeps the one-second cadence.
	let lastHiddenAsk = 0;
	function hiddenAskDue(now) {
		if (globalThis.document?.visibilityState === "visible") return true;
		if (now - lastHiddenAsk < 5000) return false;
		lastHiddenAsk = now;
		return true;
	}

	async function tick() {
		if (busy || !hiddenAskDue(Date.now())) return;
		busy = true;
		try {
			// The same quiet path the panels use: a refusal makes no note, state.error or banner.
			const answer = await invoke("ui.state", {}, { quiet: true });
			if (!answer) return;
			const scale = scaleOf(answer.fontSize);
			if (scale !== appliedScale) {
				globalThis.document.documentElement.style.setProperty("--scale", scale);
				appliedScale = scale;
			}
			const theme = answer.theme === "light" ? "light" : "dark";
			if (theme !== appliedTheme) {
				applyTheme(theme);
				appliedTheme = theme;
			}
			const pending = Array.isArray(answer.pending) ? answer.pending : [];
			for (const action of pending) dispatch(action);
		} finally {
			busy = false;
		}
	}

	if (typeof interval === "function") {
		const timer = interval(tick, UI_STATE_MS);
		if (typeof timer?.unref === "function") timer.unref();
	}
	return { tick, seed };
}
