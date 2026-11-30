// End-to-end dock padding. Nothing calls watchDockPad directly: the only entry
// points are the real terminal mount and the real browser-pane open, and every
// event below is fired through listeners those modules installed themselves.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountTerminal } from "./terminal.js";
import { createBrowserPane } from "./browser-pane.js";
import { PAD_PROPERTY } from "./transcript-dock-pad.js";

function rig() {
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

test("the real terminal mount follows open, window resize, growth, fullscreen and close", async () => {
	const r = rig();
	try {
		const ctx = { crust: r.crust };
		const terminal = mountTerminal(ctx, { resizeMs: 5 });
		expect(r.pad()).toBe("0px");
		const host = r.terminalHost();
		host.rect = { x: 0, y: 0, width: 600, height: 140 };
		await terminal.open();
		expect(r.pad()).toBe("140px");

		host.rect = { x: 0, y: 0, width: 600, height: 260 };
		r.resize();
		expect(r.pad()).toBe("260px");

		host.rect = { x: 0, y: 0, width: 600, height: 310 };
		r.dockGrew();
		expect(r.pad()).toBe("310px");

		host.rect = { x: 0, y: 0, width: 600, height: 420 };
		r.fullscreen();
		expect(r.pad()).toBe("420px");

		await terminal.close();
		expect(r.pad()).toBe("0px");
	} finally {
		r.restore();
	}
});

test("a lazily mounted browser dock is observed, re-measured, and detached on unmount", async () => {
	const r = rig();
	try {
		const ctx = { crust: r.crust };
		const terminal = mountTerminal(ctx, { resizeMs: 5 });
		expect(r.pad()).toBe("0px");

		const pane = createBrowserPane({ crust: r.crust, doc: r.doc, win: r.win, delay: 5, pollMs: 2 });
		await pane.open();
		expect(r.pad()).toBe("220px");
		r.dockChange(); // the real MutationObserver fires on the host insertion
		const browser = r.browserHost();
		const watcher = r.observers.find((o) => o.nodes.has(browser));
		expect(watcher).toBeDefined();

		r.browserHeight(330);
		r.resize();
		expect(r.pad()).toBe("330px");

		r.browserHeight(360);
		r.dockGrew();
		expect(r.pad()).toBe("360px");

		await pane.close();
		expect(r.pad()).toBe("0px");
		r.dockChange();
		expect(watcher.nodes.has(browser)).toBe(false);
		expect(watcher.unobserved).toContain(browser);

		const terminalHost = r.terminalHost();
		terminalHost.rect = { x: 0, y: 0, width: 600, height: 150 };
		await terminal.open();
		expect(r.pad()).toBe("150px");
		terminalHost.remove(); // unmount without going through close()
		r.dockChange();
		expect(watcher.nodes.has(terminalHost)).toBe(false);
		expect(watcher.unobserved).toContain(terminalHost);

		ctx.dockPad.stop();
		expect(watcher.disconnected).toBe(true);
		expect(r.mutations.every((m) => m.disconnected === true)).toBe(true);
		expect(r.pad()).toBe("0px");
		await terminal.close();
	} finally {
		r.restore();
	}
});
