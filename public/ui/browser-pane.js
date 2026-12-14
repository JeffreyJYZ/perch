// Embedded browser pane: native sibling view, bounds synced on resize.
import { boundsOf, nextFrame, OPEN_FRAMES, usable } from "./browser-pane.frame.js";
import { buildHost } from "./browser-pane.dom.js";
import { hostOf, paint, reduced } from "./browser-pane.status.js";
import { createCaller } from "./browser-pane.bridge.js";
import { syncDockPad } from "./transcript-dock-pad.js";
export const SURFACE_LABEL = "perch-browser";
export const DEFAULT_URL = "https://github.com";
export const ALLOWED_ORIGINS = ["https://github.com", "https://developer.mozilla.org"];
const RESIZE_MS = 100;
const POLL_MS = 250;
const LOAD_DEADLINE_MS = 30000; // 30s: slow page safe, stuck load recoverable
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export function createBrowserPane({
	crust = globalThis.window?.crust,
	doc = globalThis.document,
	win = globalThis.window,
	delay = RESIZE_MS,
	pollMs = POLL_MS,
	loadDeadlineMs = LOAD_DEADLINE_MS,
	initialUrl = DEFAULT_URL,
	Observer = globalThis.ResizeObserver,
} = {}) {
	let view = null;
	let active = false;
	let opening = false;
	let generation = 0;
	const expired = new Set();
	let observer = null;
	let timer = null;
	let loadCommand = "open";
	let loadUrl = "";
	const call = createCaller(crust, SURFACE_LABEL);
	const motionOff = () => reduced(win, doc);
	const ensure = () =>
		(view ??= buildHost(doc, {
			initialUrl,
			origins: ALLOWED_ORIGINS,
			onGo: () => void navigate(),
			onClose: () => void close(),
			onRetry: () => retry(),
		}));

	function fail(reason) {
		paint(view, "failed", { host: hostOf(loadUrl), reason, reduce: motionOff() });
	}

	function start(command, url) {
		loadCommand = command;
		loadUrl = url;
		paint(view, "loading", { host: hostOf(url), reduce: motionOff() });
	}

	function scheduleBounds() {
		if (!active) return;
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			if (!active) return;
			syncDockPad(doc);
			void call("setBounds", { bounds: boundsOf(view.surface) }).then((res) => {
				if (!res.ok) paint(view, "note", { reason: res.reason });
			});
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

	async function pollState(ticket) {
		const deadline = setTimeout(() => {
			if (ticket !== generation || !active) return;
			expired.add(ticket);
			fail("Timed out waiting for the page to load");
		}, loadDeadlineMs);
		try {
			while (ticket === generation && active && !expired.has(ticket)) {
				await wait(pollMs);
				if (ticket !== generation || !active || expired.has(ticket)) return;
				const res = await call("state");
				if (ticket !== generation || !active || expired.has(ticket)) return;
				if (!res.ok) {
					clearTimeout(deadline);
					return fail(res.reason);
				}
				if (!res.value?.loading) {
					clearTimeout(deadline);
					paint(view, "ready", { attached: res.value?.attached === true });
					return;
				}
			}
		} finally {
			clearTimeout(deadline);
		}
	}

	async function load(command, url, bounds, ticket = ++generation) {
		start(command, url);
		const args = command === "open" ? { url, bounds } : { url };
		const res = await call(command, args);
		if (ticket !== generation) return false;
		if (!res.ok) {
			fail(res.reason);
			return false;
		}
		if (command === "open") {
			active = true;
			watch();
		}
		const state = await call("state");
		if (ticket !== generation || !active) return false;
		if (!state.ok) {
			fail(state.reason);
			return false;
		}
		if (state.value?.loading) void pollState(ticket);
		else paint(view, "ready", { attached: state.value?.attached === true });
		return true;
	}

	async function open() {
		if (active || opening) return;
		opening = true;
		const ticket = ++generation;
		try {
			ensure(); // mount first; the new host has no rect until layout runs in a later frame
			const url = (view.input.value ?? "").trim();
			if (!url) {
				paint(view, "empty", { hideSurface: true });
				return;
			}
			start("open", url); // the strip appears before the frame wait, not after the first state read
			let bounds = null;
			for (let i = 0; i < OPEN_FRAMES && ticket === generation; i += 1) {
				await nextFrame(win);
				if (ticket !== generation) return;
				const rect = boundsOf(view.surface);
				if (usable(rect)) {
					bounds = rect;
					syncDockPad(doc);
					break;
				}
			}
			if (ticket !== generation) return;
			if (!bounds) {
				fail(`host measured 0 height after ${OPEN_FRAMES} frames`);
				return;
			}
			await load("open", url, bounds, ticket);
		} finally {
			if (ticket === generation) opening = false;
		}
	}

	async function navigate() {
		if (!active) return;
		const url = (view.input.value ?? "").trim();
		if (!url) {
			paint(view, "empty");
			return;
		}
		await load("navigate", url);
	}

	function retry() {
		if (!view || !loadUrl) return;
		view.input.value = loadUrl;
		if (active) void navigate();
		else void open();
	}

	async function close() {
		if (!active && !opening) return;
		generation += 1; // a pending open or poll sees a stale ticket and bails out
		opening = false;
		const wasActive = active;
		active = false; // set first: a second Close is a no-op even while this one is in flight.
		unwatch();
		const answer = wasActive ? await call("close") : null;
		view?.host.remove?.();
		view = null;
		syncDockPad(doc);
		return answer;
	}

	return { open, close, navigate, toggle: () => (active ? close() : open()), isOpen: () => active };
}