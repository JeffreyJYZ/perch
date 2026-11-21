// Bottom terminal dock. Self-mounted: it creates its host and links its CSS at runtime,
// so index.html stays untouched. One pty at a time; output arrives as base64 frames.
// Pure byte/key/grid rules live in terminal-core.js and are re-exported for tests.

import { createScreen, debounce, decodeFrame, gridSize, keyBytes, linkStyles, RESIZE_MS } from "./terminal-core.js";

export { DEFAULT_COLS, DEFAULT_ROWS, RESIZE_MS, STYLE_HREF } from "./terminal-core.js";
export { createScreen, decodeFrame, gridSize, keyBytes, debounce } from "./terminal-core.js";

// In-flow next to the composer: the transcript shrinks and the composer stays whole.
// Only a document with no main column at all falls back to a body overlay.
function dockParent(doc) {
	const parentOf = (node) => node?.parentNode ?? node?.parent;
	const root = doc?.querySelector?.(".composer-root");
	if (parentOf(root)?.insertBefore) return { parent: parentOf(root), before: root };
	const composer = doc?.getElementById?.("composer");
	if (parentOf(composer)?.insertBefore) return { parent: parentOf(composer), before: composer };
	const main = doc?.querySelector?.("main.main") ?? doc?.querySelector?.("main");
	if (main?.appendChild) return { parent: main, before: null };
	return { parent: doc?.body ?? doc?.getElementById?.("app"), before: null, overlay: true };
}

/** Build the dock. Returns the one toggle the chord and the palette row both call. */
export function mount(ctx = {}, options = {}) {
	const doc = globalThis.document;
	const crust = ctx.crust ?? globalThis.window?.crust ?? options.crust;
	linkStyles(doc);

	const host = doc.createElement("div");
	host.id = "terminal-dock";
	host.className = "terminal-dock";
	host.hidden = true;
	const bar = doc.createElement("div");
	bar.className = "terminal-bar";
	const title = doc.createElement("span");
	title.className = "terminal-title";
	title.textContent = "Terminal";
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "terminal-close";
	closeButton.textContent = "Close";
	closeButton.setAttribute("aria-label", "Close terminal");
	bar.append(title, closeButton);
	const log = doc.createElement("pre");
	log.id = "terminal-log";
	log.className = "terminal-log";
	log.setAttribute("role", "log");
	log.setAttribute("aria-label", "Terminal output");
	const line = doc.createElement("p");
	line.className = "terminal-error";
	line.setAttribute("role", "status");
	line.setAttribute("aria-live", "polite");
	const input = doc.createElement("input");
	input.type = "text";
	input.className = "terminal-input";
	input.setAttribute("aria-label", "Terminal input");
	input.autocomplete = "off";
	input.setAttribute("autocapitalize", "off");
	input.setAttribute("spellcheck", "false");
	host.append(bar, log, line, input);
	const spot = dockParent(doc);
	if (spot.overlay) host.classList.add("terminal-dock--overlay");
	if (spot.before) spot.parent.insertBefore(host, spot.before);
	else spot.parent.appendChild(host);

	let id = null;
	let decoder = null;
	let screen = null;
	let offData = null;
	let offExit = null;
	let observer = null;
	let resizeListening = false;

	function refusal(answer) {
		const raw = answer?.message ?? (answer instanceof Error ? answer.message : answer);
		line.textContent = raw == null ? "" : String(raw);
	}

	async function call(command, args) {
		if (!crust?.invoke) {
			refusal({ message: "Bridge unavailable — the terminal needs crust." });
			return null;
		}
		try {
			const answer = await crust.invoke("pty", command, args);
			if (answer?.ok === false) {
				refusal(answer);
				return null;
			}
			line.textContent = "";
			return answer;
		} catch (error) {
			refusal(error);
			return null;
		}
	}

	const scheduleResize = debounce(() => {
		if (id) void call("resize", { id, ...gridSize(log.getBoundingClientRect?.()) });
	}, options.resizeMs ?? RESIZE_MS);

	function detach() {
		offData?.();
		offExit?.();
		offData = null;
		offExit = null;
		observer?.disconnect?.();
		observer = null;
		if (resizeListening) globalThis.window?.removeEventListener?.("resize", scheduleResize);
		resizeListening = false;
		scheduleResize.cancel();
	}

	function onData(payload) {
		if (!id || (payload?.id != null && payload.id !== id)) return;
		if (!decoder) decoder = new TextDecoder();
		const text = decoder.decode(decodeFrame(payload?.chunk), { stream: true });
		if (text) {
			if (!screen) screen = createScreen();
			screen.write(text);
			log.textContent = screen.text();
		}
		log.scrollTop = log.scrollHeight;
	}

	function onExit(payload) {
		if (!id || (payload?.id != null && payload.id !== id)) return;
		detach();
		id = null;
		decoder = null;
		screen = null;
	}

	async function open() {
		if (id) return;
		host.hidden = false;
		decoder = new TextDecoder();
		screen = createScreen();
		const answer = await call("open", gridSize(log.getBoundingClientRect?.()));
		if (!answer || answer.ok === false || !answer.id) return; // refusal stays on this line
		id = answer.id;
		if (crust?.listen) {
			offData = crust.listen("pty-data", onData);
			offExit = crust.listen("pty-exit", onExit);
		}
		const RO = globalThis.ResizeObserver;
		if (RO && typeof host.getBoundingClientRect === "function") {
			observer = new RO(() => scheduleResize());
			observer.observe(host);
		}
		if (globalThis.window?.addEventListener) {
			globalThis.window.addEventListener("resize", scheduleResize);
			resizeListening = true;
		}
		input.focus?.();
	}

	async function close() {
		const closing = id;
		detach();
		id = null;
		decoder = null;
		screen = null;
		log.textContent = "";
		if (closing && !(await call("close", { id: closing }))) return; // refusal stays visible
		line.textContent = "";
		host.hidden = true;
	}

	input.addEventListener("keydown", (event) => {
		const bytes = id ? keyBytes(event) : null;
		if (bytes === null) return;
		event.preventDefault?.();
		event.stopPropagation?.();
		input.value = "";
		void call("write", { id, data: bytes });
	});
	closeButton.addEventListener("click", () => void close());

	const api = {
		host, log, line, input, open, close,
		toggle: () => (id ? close() : open()),
		isOpen: () => id !== null,
		resize: () => scheduleResize(),
	};
	ctx.terminal = api; // the only toggle the chord and the palette row share
	return api;
}
