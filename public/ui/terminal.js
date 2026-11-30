// Bottom terminal dock. Self-mounted: it creates its host and links its CSS at runtime,
// so index.html stays untouched. One pty at a time; output arrives as base64 frames.
// Pure byte/key/grid rules live in terminal-core.js and are re-exported for tests.

import { createScreen, debounce, decodeFrame, gridSize, keyBytes, linkStyles, RESIZE_MS } from "./terminal-core.js";
import { paintOutput, stripBootNoise } from "./terminal-lines.js";
import { buildDock } from "./terminal-dock-dom.js";
import { dockPadWatch } from "./transcript-dock-pad.js";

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
	const win = globalThis.window;
	const crust = ctx.crust ?? win?.crust ?? options.crust;
	const pad = () => dockPadWatch(doc, win)?.sync();
	linkStyles(doc);

	const { host, frame, log, empty, prompt, input, line, closeButton } = buildDock(doc);
	const spot = dockParent(doc);
	if (spot.overlay) host.classList.add("terminal-dock--overlay");
	if (spot.before) spot.parent.insertBefore(host, spot.before);
	else spot.parent.appendChild(host);
	// The terminal mounts at boot and persists, so it owns the one global watcher.
	// It observes both docks and follows the browser pane appearing and going away.
	ctx.dockPad = dockPadWatch(doc, win);
	pad();

	let id = null;
	let decoder = null;
	let screen = null;
	let submitted = "";
	let bootNoiseLine = "";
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
		pad();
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
			// The pty is ours: drop only the rc-sourcing line the boot shell emits.
			const view = stripBootNoise(screen.text(), bootNoiseLine);
			bootNoiseLine = view.noiseLine;
			paintOutput(log, view.text, doc, submitted);
			empty.hidden = Boolean(view.text);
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
		pad();
		decoder = new TextDecoder();
		screen = createScreen();
		submitted = "";
		bootNoiseLine = "";
		log.replaceChildren();
		empty.hidden = false;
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
		submitted = "";
		bootNoiseLine = "";
		log.textContent = "";
		empty.hidden = false;
		if (closing && !(await call("close", { id: closing }))) return; // refusal stays visible
		line.textContent = "";
		host.hidden = true;
		pad();
	}

	input.addEventListener("keydown", (event) => {
		const bytes = id ? keyBytes(event) : null;
		if (bytes === null) return;
		event.preventDefault?.();
		event.stopPropagation?.();
		if (event.key === "Enter") submitted = String(input.value ?? "").trim();
		input.value = "";
		void call("write", { id, data: bytes });
	});
	closeButton.addEventListener("click", () => void close());

	const api = {
		host, frame, log, empty, prompt, line, input, open, close,
		toggle: () => (id ? close() : open()),
		isOpen: () => id !== null,
		resize: () => scheduleResize(),
	};
	ctx.terminal = api; // the only toggle the chord and the palette row share
	return api;
}
