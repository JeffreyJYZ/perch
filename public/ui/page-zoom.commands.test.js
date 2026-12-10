// The command surface around the controller: view.zoom* routing, the mount helper's
// return value, and the receiver discipline WebKit requires of DOM methods.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { ZOOM_DEFAULT, createPageZoom, mountPageZoom } from "./page-zoom.js";
import { createCommander } from "./commands.js";
import { harness } from "./page-zoom.harness.js";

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
	expect(row.children[3].textContent).toBe("Reset");
});

test("mountPageZoom returns the bound controller", () => {
	const h = harness();
	const direct = mountPageZoom({ doc: h.doc, win: h.win });
	expect(direct.get()).toBe(ZOOM_DEFAULT);
	expect(typeof direct.step).toBe("function");
});
