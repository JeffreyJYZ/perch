// Status strings and DOM painting for the embedded browser pane. Pure: no crust, no timers.
// Hosts are bare hostnames — never credentials, port, path or query.
import { MOTION_ATTRIBUTE, REDUCE_VALUE } from "./motion.js";

export const EMPTY_HINT = "Enter a URL";
const ELLIPSIS = "\u2026";
const ANIM = "browser-placeholder-anim";

export function hostOf(raw) {
	const value = String(raw ?? "").trim();
	if (!value) return "";
	try {
		return new URL(value).hostname; // hostname drops credentials and any explicit port
	} catch {
		const bare = value.replace(/^[a-z][a-z\d+.-]*:\/\//i, "");
		return bare.slice(bare.lastIndexOf("@") + 1).split(/[/?#]/, 1)[0];
	}
}

export const loadingText = (host) => `Loading ${host}${ELLIPSIS}`;
export const failureText = (host) => `Could not load ${host}`;

/** OS preference and the app's explicit setting agree: either one opts out of motion. */
export function reduced(win, doc) {
	if (win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true) return true;
	return doc?.documentElement?.getAttribute?.(MOTION_ATTRIBUTE) === REDUCE_VALUE;
}

export function paint(view, phase, detail = {}) {
	const { host = "", reason = "", reduce = false, hideSurface = false, attached = false } = detail;
	const surface = view.surface;
	if (view.empty) view.empty.hidden = phase !== "empty";
	const name = host || hostOf(view.input?.value ?? "");
	if (view.placeholderName) view.placeholderName.textContent = name;
	// The status strip owns the loading sentence; the viewport shows only the host.
	if (view.placeholderLoading) view.placeholderLoading.textContent = "";
	if (view.placeholder) view.placeholder.hidden = attached && phase === "ready";
	switch (phase) {
		case "loading":
			view.status.textContent = loadingText(host);
			view.error.textContent = "";
			view.retry.hidden = true;
			view.placeholder.classList.toggle(ANIM, !reduce);
			surface.hidden = false;
			surface.classList.add("is-loading");
			break;
		case "ready":
			view.status.textContent = attached === false ? "Loaded in the native view" : "";
			view.error.textContent = "";
			view.retry.hidden = true;
			view.placeholder.classList.remove(ANIM);
			view.placeholder.hidden = true;
			surface.hidden = false;
			surface.classList.remove("is-loading");
			break;
		case "failed":
			view.status.textContent = failureText(host);
			view.error.textContent = reason;
			view.retry.hidden = !reason;
			view.placeholder.classList.remove(ANIM);
			surface.hidden = false;
			surface.classList.remove("is-loading");
			break;
		case "empty":
			view.status.textContent = EMPTY_HINT;
			view.error.textContent = "";
			view.retry.hidden = true;
			view.placeholder.classList.remove(ANIM);
			surface.classList.remove("is-loading");
			surface.hidden = hideSurface;
			break;
		case "note":
			view.error.textContent = reason;
			break;
	}
}
