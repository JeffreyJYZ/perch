import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, clampZoom, createPageZoom, mountPageZoom } from "./page-zoom.js";
import { createCommander } from "./commands.js";

function harness() {
	const documentElement = make("html");
	const appearance = make("section");
	appearance.id = "section-appearance";
	const keyListeners = [];
	let wheelFn;
	let wheelOptions;
	const doc = {
		documentElement,
		getElementById: (id) => (id === "section-appearance" ? appearance : null),
		createElement: make,
		addEventListener(type, fn) {
			if (type === "keydown") keyListeners.push(fn);
		},
		removeEventListener() {},
	};
	const win = {
		addEventListener(type, fn, options) {
			if (type === "wheel") {
				wheelFn = fn;
				wheelOptions = options;
			}
		},
		removeEventListener() {},
	};
	const zoom = createPageZoom({ doc, win }).mount();
	const fireKey = (key, mods = {}) => {
		const event = {
			key,
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			preventDefault() {},
			...mods,
		};
		for (const fn of keyListeners) fn(event);
		return event;
	};
	return {
		zoom, doc, win, documentElement, appearance, fireKey,
		wheel: (event) => wheelFn(event),
		wheelOptions: () => wheelOptions,
	};
}

test("100 → Cmd+= → 110 → Cmd+0 → 100", () => {
	const h = harness();
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(h.documentElement.style.zoom).toBe("100%");
	h.zoom.step(1);
	expect(h.zoom.get()).toBe(110);
	expect(h.documentElement.style.zoom).toBe("110%");
	h.zoom.reset();
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(h.documentElement.style.zoom).toBe("100%");
	h.fireKey("=", { metaKey: true });
	expect(h.zoom.get()).toBe(110);
	h.fireKey("0", { metaKey: true });
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
});

test("ctrl+wheel calls preventDefault and zooms up one step", () => {
	const h = harness();
	let prevented = 0;
	h.wheel({ ctrlKey: true, deltaY: -120, preventDefault: () => { prevented++; } });
	expect(h.zoom.get()).toBe(110);
	expect(prevented).toBe(1);
	expect(h.wheelOptions()).toEqual({ passive: false });
});

test("meta+wheel zooms down; a plain wheel does neither", () => {
	const h = harness();
	h.zoom.step(1);
	h.wheel({ metaKey: true, deltaY: 120, preventDefault() {} });
	expect(h.zoom.get()).toBe(100);
	let prevented = 0;
	h.wheel({ deltaY: -120, preventDefault: () => { prevented++; } });
	expect(h.zoom.get()).toBe(100);
	expect(prevented).toBe(0);
});

test("clamping holds at 50 and 200", () => {
	expect(clampZoom(NaN)).toBe(ZOOM_DEFAULT);
	expect(clampZoom(30)).toBe(ZOOM_MIN);
	expect(clampZoom(999)).toBe(ZOOM_MAX);
	const h = harness();
	for (let i = 0; i < 20; i++) h.zoom.step(-1);
	expect(h.zoom.get()).toBe(ZOOM_MIN);
	expect(h.documentElement.style.zoom).toBe("50%");
	for (let i = 0; i < 30; i++) h.zoom.step(1);
	expect(h.zoom.get()).toBe(ZOOM_MAX);
	expect(h.documentElement.style.zoom).toBe("200%");
});

test("page zoom never writes font size or --scale", () => {
	const h = harness();
	h.zoom.step(1);
	expect(h.documentElement.style.fontSize).toBe(undefined);
	expect(h.documentElement.style.getPropertyValue?.("--scale")).toBe(undefined);
});

test("zoom row separates value and action by one token gap, neither full-width", () => {
	const css = readFileSync(new URL("./settings-appearance.css", import.meta.url), "utf8");
	const rule = (selector) => {
		const at = css.indexOf(`${selector} {`);
		expect(at).toBeGreaterThanOrEqual(0);
		return css.slice(at, css.indexOf("}", at) + 1);
	};
	const row = rule("#settings .settings .appearance-rail-row[data-page-zoom-row]");
	const value = rule("#settings .settings .appearance-rail-row[data-page-zoom-row] > [data-page-zoom-value]");
	const action = rule("#settings .settings .appearance-rail-row[data-page-zoom-row] > .appearance-rail-move");
	expect(row).toContain("gap: var(--p-space-3)");
	expect(value).toContain("margin-inline-start: auto");
	expect(action).toContain("width: auto");
	expect(action).toContain("min-width: var(--p-row-md)");
	expect(`${value}${action}`).not.toContain("width: 100%");
});

test("Appearance holds a read-only value with a Reset button", () => {
	const h = harness();
	const row = h.appearance.children[0];
	expect(row.getAttribute("data-page-zoom-row")).toBe("");
	expect(row.children.map((kid) => kid.textContent)).toEqual(["Page zoom", "100%", "Reset"]);
	h.zoom.step(1);
	expect(row.children[1].textContent).toBe("110%");
	row.children[2].fire("click");
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(row.children[1].textContent).toBe("100%");
});

test("view.zoomIn / view.zoomOut / view.zoomReset drive the same controller", async () => {
	const h = harness();
	const command = createCommander({
		ctx: { state: { get: () => null, set() {} } },
		invoke: async () => undefined,
		note() {},
		controls: { pageZoom: h.zoom },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	await command("view.zoomIn");
	expect(h.zoom.get()).toBe(110);
	await command("view.zoomIn");
	expect(h.zoom.get()).toBe(120);
	await command("view.zoomOut");
	expect(h.zoom.get()).toBe(110);
	await command("view.zoomReset");
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
});

test("DOM methods keep their receiver (WebKit illegal invocation)", () => {
	const documentElement = make("html");
	const style = {};
	Object.defineProperty(style, "zoom", {
		set(value) {
			if (this !== style) throw new Error("style setter lost its receiver");
			this._zoom = value;
		},
		get() { return this._zoom; },
	});
	documentElement.style = style;
	const appearance = make("section");
	appearance.id = "section-appearance";
	const doc = {
		documentElement,
		getElementById(id) {
			if (this !== doc) throw new Error("getElementById lost its receiver");
			return id === "section-appearance" ? appearance : null;
		},
		createElement(tag) {
			if (this !== doc) throw new Error("createElement lost its receiver");
			return make(tag);
		},
		addEventListener() {
			if (this !== doc) throw new Error("keydown addEventListener lost its receiver");
		},
		removeEventListener() {},
	};
	const win = {
		addEventListener() {
			if (this !== win) throw new Error("wheel addEventListener lost its receiver");
		},
		removeEventListener() {},
	};
	expect(() => createPageZoom({ doc, win }).mount()).not.toThrow();
	expect(style.zoom).toBe("100%");
	const row = appearance.children[0];
	expect(row.getAttribute("data-page-zoom-row")).toBe("");
	expect(row.children[2].textContent).toBe("Reset");
});

test("mountPageZoom returns the bound controller", () => {
	const h = harness();
	const direct = mountPageZoom({ doc: h.doc, win: h.win });
	expect(direct.get()).toBe(ZOOM_DEFAULT);
	expect(typeof direct.step).toBe("function");
});
