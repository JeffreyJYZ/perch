// Fake DOM and observers for the dock-pad wiring tests. No app launch, no network.
// Every event a test fires reaches a listener the real page modules installed.
import { make } from "./test-dom.js";
import { PAD_PROPERTY } from "./transcript-dock-pad.js";

export function rig() {
	const saved = {
		doc: globalThis.document,
		win: globalThis.window,
		ro: globalThis.ResizeObserver,
		mo: globalThis.MutationObserver,
	};
	const body = make("body");
	body.nodeType = 1; // the real MutationObserver is only used on a real document body
	const head = make("head");
	const main = make("main");
	main.className = "main";
	const transcript = make("div");
	transcript.id = "transcript";
	const composer = make("div");
	composer.className = "composer-root";
	composer.id = "composer";
	main.append(transcript, composer);
	composer.parentNode = main;
	body.append(main);

	const docEvents = new Map();
	const winEvents = new Map();
	const add = (map) => (type, fn) => {
		const list = map.get(type) ?? [];
		list.push(fn);
		map.set(type, list);
	};
	const remove = (map) => (type, fn) => {
		const list = map.get(type) ?? [];
		const at = list.indexOf(fn);
		if (at >= 0) list.splice(at, 1);
	};
	const fire = (map, type) => {
		for (const fn of [...(map.get(type) ?? [])]) fn();
	};
	const byClass = (node, cls) => {
		if (!node?.children) return null;
		if ((node.className ?? "").split(/\s+/).includes(cls)) return node;
		for (const kid of node.children) {
			const hit = byClass(kid, cls);
			if (hit) return hit;
		}
		return null;
	};

	let browserHeight = 220;
	const doc = {
		body,
		head,
		createElement(tag) {
			const node = make(tag);
			node.getBoundingClientRect = () => node.rect ?? { x: 0, y: 0, width: 600, height: browserHeight };
			return node;
		},
		getElementById: (id) => (id === "composer" ? composer : id === "transcript" ? transcript : null),
		querySelector(selector) {
			if (selector === "#transcript") return transcript;
			if (selector === ".composer-root") return composer;
			if (selector === ".browser-pane") return byClass(body, "browser-pane");
			if (selector === ".terminal-dock:not([hidden])") {
				const dock = byClass(body, "terminal-dock");
				return dock && !dock.hidden ? dock : null;
			}
			return null;
		},
		addEventListener: add(docEvents),
		removeEventListener: remove(docEvents),
	};
	const crust = {
		invoke: async (_namespace, command) => {
			if (command === "open") return { ok: true, id: "pty-1" };
			if (command === "state") return { ok: true, loading: false };
			return { ok: true };
		},
		listen: () => () => {},
	};
	const win = {
		crust,
		requestAnimationFrame(fn) {
			setTimeout(() => fn(performance.now()), 0);
		},
		cancelAnimationFrame() {},
		matchMedia: () => ({ matches: false }),
		addEventListener: add(winEvents),
		removeEventListener: remove(winEvents),
	};

	const observers = [];
	class RO {
		constructor(fn) {
			this.fn = fn;
			this.nodes = new Set();
			observers.push(this);
		}
		observe(node) { this.nodes.add(node); }
		unobserve(node) {
			this.nodes.delete(node);
			(this.unobserved ??= []).push(node);
		}
		disconnect() {
			this.nodes.clear();
			this.disconnected = true;
		}
		fire() { this.fn(); }
	}
	const mutations = [];
	class MO {
		constructor(fn) {
			this.fn = fn;
			mutations.push(this);
		}
		observe(node, options) {
			this.node = node;
			this.options = options;
		}
		disconnect() { this.disconnected = true; }
		fire() { this.fn(); }
	}
	globalThis.document = doc;
	globalThis.window = win;
	globalThis.ResizeObserver = RO;
	globalThis.MutationObserver = MO;

	return {
		doc, win, crust, body, observers, mutations,
		pad: () => transcript.style[PAD_PROPERTY],
		browserHeight: (height) => { browserHeight = height; },
		resize: () => fire(winEvents, "resize"),
		fullscreen: () => {
			fire(docEvents, "fullscreenchange");
			fire(winEvents, "fullscreenchange");
		},
		dockChange: () => { for (const m of mutations) m.fire(); },
		dockGrew: () => { for (const o of observers) o.fire(); },
		terminalHost: () => byClass(body, "terminal-dock"),
		browserHost: () => byClass(body, "browser-pane"),
		restore() {
			globalThis.document = saved.doc;
			globalThis.window = saved.win;
			globalThis.ResizeObserver = saved.ro;
			globalThis.MutationObserver = saved.mo;
		},
	};
}
