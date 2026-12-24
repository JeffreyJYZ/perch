// Page-unit harness for the browser pane: a stub bridge and a stub DOM, no network, no app launch.
// Every created node reports the same mutable rect, so a test can move the reserved rectangle.
import { find, make } from "./test-dom.js";
import { createBrowserPane, DEFAULT_URL } from "./browser-pane.js";

export const RECT_A = { x: 12, y: 34, width: 480, height: 260 };
export const RECT_B = { x: 20, y: 48, width: 640, height: 360 };
export const REFUSAL =
	'browser.open: origin https://example.com is not in browser.origins (allowed: https://github.com, https://developer.mozilla.org)';

export function harness({
	refusal = null,
	answers = {},
	delay = 10,
	pollMs = 2,
	loadDeadlineMs = 30000,
	url = DEFAULT_URL,
	reduceMotion = false,
	rects = null,
	manualFrames = false,
} = {}) {
	const saved = {
		doc: globalThis.document,
		win: globalThis.window,
		observer: globalThis.ResizeObserver,
	};
	const calls = [];
	let rect = { ...RECT_A };
	const measured = rects ? [...rects] : [];
	const frames = [];
	let frameId = 0;
	let onResize = null;
	let observed = null;
	const listeners = new Map();

	const crust = {
		async invoke(namespace, command, args) {
			calls.push({ namespace, command, args });
			if (refusal && command === refusal.command) {
				if (refusal.throw) throw new Error(refusal.message);
				return { ok: false, code: "bad-request", message: refusal.message };
			}
			const value = Object.prototype.hasOwnProperty.call(answers, command)
				? answers[command]
				: command === "state"
					? { ok: true, loading: false, title: "GitHub", url: "https://github.com/" }
					: { ok: true };
			return typeof value === "function" ? value(args) : value;
		},
	};

	const create = (tag) => {
		const node = make(tag);
		node.getBoundingClientRect = () => ({ ...(measured.length ? measured.shift() : rect) });
		return node;
	};
	const doc = { createElement: create, head: make("head"), body: make("body") };
	const composer = make("div");
	composer.id = "composer";
	const main = make("main");
	main.append(composer);
	doc.body.append(main);
	composer.parentNode = main; // test-dom uses `.parent`; production inserts before `parentNode`
	doc.getElementById = (id) => (id === "composer" ? composer : null);
	const win = {
		crust,
		matchMedia: (query) => ({
			matches: reduceMotion && query.includes("prefers-reduced-motion"),
		}),
		requestAnimationFrame(fn) {
			const id = ++frameId;
			if (manualFrames) frames.push({ id, fn });
			else setTimeout(() => fn(performance.now()), 0);
			return id;
		},
		cancelAnimationFrame(id) {
			const at = frames.findIndex((f) => f.id === id);
			if (at >= 0) frames.splice(at, 1);
		},
		addEventListener(type, fn) {
			listeners.set(type, fn);
		},
		removeEventListener(type, fn) {
			if (listeners.get(type) === fn) listeners.delete(type);
		},
	};
	class FakeObserver {
		constructor(fn) {
			onResize = fn;
		}
		observe(node) {
			observed = node;
		}
		disconnect() {
			observed = null;
		}
	}
	globalThis.document = doc;
	globalThis.window = win;
	globalThis.ResizeObserver = FakeObserver;

	const pane = createBrowserPane({
		crust, doc, win, delay, pollMs, loadDeadlineMs, initialUrl: url, Observer: FakeObserver,
	});
	return {
		calls,
		pane,
		doc,
		win,
		host: () => find(doc.body, "browser-pane"),
		surface: () => find(doc.body, "browser-surface"),
		setRect(next) {
			rect = { ...next };
		},
		resize() {
			onResize?.();
		},
		windowResize() {
			listeners.get("resize")?.();
		},
		observed: () => observed,
		frame() {
			frames.shift()?.fn(performance.now());
		},
		pendingFrames: () => frames.length,
		get listeners() {
			return listeners;
		},
		restore() {
			globalThis.document = saved.doc;
			globalThis.window = saved.win;
			globalThis.ResizeObserver = saved.observer;
		},
	};
}