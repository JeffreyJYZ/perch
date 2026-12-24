import { make } from "./test-dom.js";
import { mount } from "./settings.js";
import { sectionsOf } from "./settings-index.js";

export const TITLES = [
	"Provider", "Model", "Enabled models", "Worktrees", "Language", "Tool shell",
	"Notifications", "Timeline", "Appearance", "Font", "Web search",
	"Keyboard shortcuts", "MCP servers", "Extensions", "About",
];
export const CONTROL_TEXT = /Auto|English|中文|العربية/;

/** Mount the real settings page into a DOM with layout edges and a frame loop. */
export function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const tops = new Map();
	const frames = [];
	const listeners = {};
	const container = make("div");
	container.className = "settings-root";
	container.scrollTop = 0;
	container.getBoundingClientRect = () => ({ top: container.scrollTop });
	container.removeEventListener = () => {};
	const create = (tag) => {
		const node = make(tag);
		let ownText = "";
		Object.defineProperty(node, "textContent", {
			get: () => ownText + (node.children || []).map((child) => child.textContent || "").join(""),
			set: (value) => { ownText = String(value); },
			configurable: true,
		});
		Object.defineProperty(node, "parentElement", { get: () => node.parent });
		node.getBoundingClientRect = () => ({ top: tops.get(node) ?? 1000 });
		node.scrollIntoView = () => {};
		node.focus = () => {};
		return node;
	};
	globalThis.document = {
		documentElement: create("html"),
		activeElement: null,
		createElement: create,
		getElementById: () => null,
	};
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
		removeEventListener() {},
		requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
		cancelAnimationFrame() {},
	};
	const state = {
		settings: {
			baseUrl: "https://x.test/v1", model: "m", theme: "dark",
			keyStored: false, mcpServers: [], keybinds: { chords: {}, refusals: [] },
		},
		settingsSection: "",
		get(key) { return this[key]; },
		set(key, value) { this[key] = value; },
	};
	mount(container, { state, subscribe() {}, command() {}, invoke() {} });
	const form = container.children[0];
	return {
		container,
		form,
		entries: sectionsOf(form),
		buttons: () => form.children.find((child) => child.id === "settings-index")
			.children[0].children.map((item) => item.children[0]),
		setTarget: (entry, top) => {
			// The row's own anchor: a card boundary, or a sub-heading inside its card.
			tops.set(entry.target, top);
			if (entry.target === entry.section) tops.set(entry.heading, top + 60);
		},
		settle() { while (frames.length) frames.shift()(); },
		fireResize() { for (const fn of listeners.resize || []) fn(); },
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}
