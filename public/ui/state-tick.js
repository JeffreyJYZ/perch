// Consumer of the backend→page mailbox. One tick reads settings and pending actions together,
// applies only values that changed, and dispatches each action id once. No DOM lookup twice.
import { scaleOf } from "./theme.js";

export const UI_STATE_MS = 1000;
const SEEN_LIMIT = 128;

export function mountStateTick({ ctx, invoke, applyTheme, interval = globalThis.setInterval }) {
	let appliedScale = null;
	let appliedTheme = null;
	let busy = false;
	const seen = new Set();
	const order = [];

	/** Boot already drew these; seed stops the first tick from writing the same values again. */
	function seed(settings) {
		if (!settings) return;
		appliedTheme = settings.theme === "light" ? "light" : "dark";
		appliedScale = scaleOf(settings.fontSize);
	}

	function dispatch(action) {
		if (!action || typeof action.action !== "string") return;
		const id = action.id;
		if (typeof id !== "string" || seen.has(id)) return;
		seen.add(id);
		order.push(id);
		if (order.length > SEEN_LIMIT) seen.delete(order.shift());
		void ctx.command(action.action, action.args ?? {});
	}

	async function tick() {
		if (busy || globalThis.document?.visibilityState !== "visible") return;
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
