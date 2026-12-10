import { make } from "./test-dom.js";
import { createPageZoom } from "./page-zoom.js";

export function harness() {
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
