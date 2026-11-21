// Embedded browser pane. The surface is a native sibling view, never DOM: the page reserves a
// solid rectangle, sends its getBoundingClientRect() as bounds, and re-sends it on every resize.
// No index.html edit — the host and its stylesheet link mount on first open.
import { boundsOf, nextFrame, OPEN_FRAMES, usable } from "./browser-pane.frame.js";

export const SURFACE_LABEL = "perch-browser";
export const DEFAULT_URL = "https://github.com";
export const ALLOWED_ORIGINS = ["https://github.com", "https://developer.mozilla.org"];
const RESIZE_MS = 100;

// One link per document, not one per module: a second window gets its own stylesheet.
const linked = new WeakSet();
function linkStyles(doc) {
	if (!doc?.head || linked.has(doc)) return;
	linked.add(doc);
	const link = doc.createElement("link");
	link.rel = "stylesheet";
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/browser-pane.css");
	doc.head.appendChild(link);
}

const sentence = (error) => String(error?.message ?? error);

/** A refusal is a typed {ok:false,message} answer or a throw. Draw crust's own sentence verbatim. */
function refusal(answer) {
	if (answer && typeof answer === "object" && answer.ok === false) {
		return typeof answer.message === "string" ? answer.message : "request failed";
	}
	return "";
}

export function createBrowserPane({
	crust = globalThis.window?.crust,
	doc = globalThis.document,
	win = globalThis.window,
	delay = RESIZE_MS,
	Observer = globalThis.ResizeObserver,
} = {}) {
	let view = null;
	let active = false;
	let opening = false;
	let generation = 0;
	let observer = null;
	let timer = null;

	// One funnel for open/navigate/state/setBounds/close: a refusal lands in the one error line.
	async function call(command, args = {}) {
		try {
			const answer = await crust?.invoke?.("browser", command, { label: SURFACE_LABEL, ...args });
			const line = refusal(answer);
			view.error.textContent = line;
			return line ? null : answer;
		} catch (error) {
			view.error.textContent = sentence(error);
			return null;
		}
	}

	/** ResizeObserver and window resize both land here; rapid events collapse to the last rect. */
	function scheduleBounds() {
		if (!active) return;
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			if (active) void call("setBounds", { bounds: boundsOf(view.surface) });
		}, delay);
	}

	function watch() {
		if (typeof Observer === "function") {
			observer = new Observer(scheduleBounds);
			observer.observe(view.surface);
		}
		win?.addEventListener?.("resize", scheduleBounds);
	}

	function unwatch() {
		observer?.disconnect?.();
		observer = null;
		win?.removeEventListener?.("resize", scheduleBounds);
		if (timer !== null) clearTimeout(timer);
		timer = null;
	}

	function build() {
		linkStyles(doc);
		const host = doc.createElement("section");
		host.className = "browser-pane";
		host.id = "browser-pane";
		host.setAttribute("role", "region");
		host.setAttribute("aria-label", "Browser");

		const head = doc.createElement("div");
		head.className = "browser-head";
		const label = doc.createElement("label");
		label.className = "browser-label";
		label.textContent = "URL";
		label.htmlFor = "browser-url";
		const input = doc.createElement("input");
		input.id = "browser-url";
		input.className = "browser-url";
		input.type = "url";
		input.value = DEFAULT_URL;
		input.setAttribute("aria-describedby", "browser-origins");
		const go = doc.createElement("button");
		go.type = "button";
		go.className = "browser-go";
		go.textContent = "Go";
		const closeButton = doc.createElement("button");
		closeButton.type = "button";
		closeButton.className = "browser-close";
		closeButton.textContent = "Close";
		head.append(label, input, go, closeButton);

		const status = doc.createElement("span");
		status.className = "browser-status";
		status.setAttribute("role", "status");
		const error = doc.createElement("p");
		error.className = "browser-error";
		error.setAttribute("aria-live", "polite");
		// The native surface is drawn over this solid rectangle: no radius above it.
		const surface = doc.createElement("div");
		surface.className = "browser-surface";
		surface.setAttribute("aria-hidden", "true");
		const origins = doc.createElement("p");
		origins.id = "browser-origins";
		origins.className = "browser-origins";
		origins.textContent = `Allowed origins: ${ALLOWED_ORIGINS.join(", ")}`;
		host.append(head, status, error, surface, origins);

		const composer = doc.getElementById?.("composer");
		if (composer?.parentNode) composer.parentNode.insertBefore(host, composer);
		else doc.body?.append?.(host);

		go.addEventListener("click", () => void navigate());
		closeButton.addEventListener("click", () => void close());
		return { host, surface, input, status, error };
	}

	const ensure = () => (view ??= build());

	async function navigate() {
		if (!active) return;
		await call("navigate", { url: view.input.value || DEFAULT_URL });
	}

	async function open() {
		if (active || opening) return;
		opening = true;
		const ticket = ++generation;
		try {
			ensure(); // mount first; the new host has no rect until layout runs in a later frame
			let bounds = null;
			for (let i = 0; i < OPEN_FRAMES && ticket === generation; i += 1) {
				await nextFrame(win);
				if (ticket !== generation) return;
				const rect = boundsOf(view.surface);
				if (usable(rect)) {
					bounds = rect;
					break;
				}
			}
			if (ticket !== generation) return;
			if (!bounds) {
				view.error.textContent = `browser.open: host measured 0 height after ${OPEN_FRAMES} frames`;
				return;
			}
			const answer = await call("open", { url: view.input.value || DEFAULT_URL, bounds });
			if (!answer || ticket !== generation) return;
			active = true;
			const state = await call("state");
			if (state && ticket === generation) {
				view.status.textContent = state.loading ? "loading" : state.title || state.url || "ready";
			}
			if (ticket === generation) watch();
		} finally {
			if (ticket === generation) opening = false;
		}
	}

	async function close() {
		if (!active && !opening) return;
		generation += 1; // a pending open sees a stale ticket and bails out
		opening = false;
		const wasActive = active;
		active = false; // set first: a second Close is a no-op even while this one is in flight.
		unwatch();
		const answer = wasActive ? await call("close") : null;
		view?.host.remove?.();
		view = null;
		return answer;
	}

	return { open, close, navigate, toggle: () => (active ? close() : open()), isOpen: () => active };
}
