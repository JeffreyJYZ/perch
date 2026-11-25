// Banner, turn label and header text live here. A boot failure never reaches the
// banner: boot calls pass { boot: true } to invoke(), so only a transcript note
// is drawn. Turn and stream failures still set state.error and land in #banner.

import { keysInclude } from "./state-keys.js";
import { mountFocusClass } from "./chrome-focus.js";
import { drawMeta, modelValue, shortModelName } from "./header-facts.js";

const byId = (id) => document.getElementById(id);

export const ACTIVE_KEY = "perch-crust:active";

/** The only writer of the bottom status line. */
export function setBanner(text) {
	const banner = byId("banner");
	if (banner) banner.textContent = text ?? "";
}

export function mountStatus(ctx) {
	mountFocusClass();

	// The model chip is a read-only label of the same settings the composer uses.
	function drawModel() {
		const chip = byId("composer-model");
		if (!chip) return;
		const label = byId("composer-model-label");
		const model = modelValue(ctx);
		// The caret lives on the button; only the inner label may carry model text.
		if (label) label.textContent = shortModelName(model) || "No model selected";
		// The full id stays on the hover title and the accessible name; the visible
		// chip only carries the short label, so a long id can never clip mid-word.
		chip.title = model || "No model selected";
		chip.setAttribute("aria-label", model ? `Current model: ${model}` : "Current model: No model selected");
		chip.classList.toggle("is-empty", !model);
	}

	// Home is a real state, not a styling guess: no active session means the
	// "No session / IDLE" strip is an announcement of absence. Hide it there.
	function drawHome() {
		const app = byId("app");
		if (app) app.dataset.home = String((ctx.state?.get?.("activeId") ?? null) == null);
	}
	ctx.subscribe((keys) => {
		if (keysInclude(keys, "settings") || keysInclude(keys, "model")) drawModel();
		if (keysInclude(keys, "streamLine")) {
			const line = byId("stream-line");
			if (line) line.textContent = ctx.state.get("streamLine");
		}
		if (keysInclude(keys, "error")) setBanner(ctx.state.get("error") ?? "");
		if (keysInclude(keys, "turn")) {
			const running = ctx.state.get("turn") === "running";
			const label = byId("turn-state");
			if (label) {
				label.textContent = running ? "Running" : "Idle";
				label.dataset.running = String(running);
				label.classList.toggle("is-running", running);
				label.classList.toggle("is-idle", !running);
			}
		}
		if (keysInclude(keys, "activeId")) {
			try {
				sessionStorage.setItem(ACTIVE_KEY, ctx.state.get("activeId") ?? "");
			} catch {
				// Storage is a convenience, not a requirement.
			}
		}
		if (keysInclude(keys, "activeId") || keysInclude(keys, "sessions")) {
			drawHome();
			const meta = (ctx.state.get("sessions") ?? []).find(
				(session) => session.id === ctx.state.get("activeId"),
			);
			const title = byId("session-title");
			const sub = byId("session-meta");
			if (title) title.textContent = meta?.title ?? "No session";
			// The project reads first; the path is the quiet second half. The session's
			// model field is seed metadata, not a project name.
			drawMeta(sub, meta);
		}
	});
	drawHome();
	drawModel();
}
