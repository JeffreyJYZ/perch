// The settings pane as the provider tests need it: the real form mounted inside the
// real wrapper, `<section id="settings" class="settings-root">`, so a pane-scoped
// selector resolves exactly as it does in the app. No backend: commands and invoke
// only record what a click asked for.
import { mount } from "./settings.js";
import { all, find, make, textOf } from "./test-dom.js";

export function harness(settings = {}) {
	const savedDocument = globalThis.document;
	const root = make("div");
	root.id = "settings";
	root.className = "settings-root";
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = { documentElement, activeElement: null, createElement: (tag) => make(tag) };
	const state = {
		settings: { baseUrl: "https://saved.test/v1", model: "saved/model", theme: "dark", keyStored: true, ...settings },
		error: undefined,
	};
	const commands = [];
	const calls = [];
	let redraw = () => {};
	const ctx = {
		state,
		subscribe(fn) {
			redraw = fn;
		},
		command(name, payload) {
			commands.push([name, payload]);
			return Promise.resolve();
		},
		async invoke(name, args, options) {
			calls.push([name, args, options]);
			return [];
		},
	};
	mount(root, ctx);
	return {
		root,
		commands,
		calls,
		chips: () => all(root, "preset-chip"),
		note: () => textOf(find(root, "preset-note")),
		field: () => all(root, "field-input").find((node) => node.getAttribute("aria-label") === "Base URL"),
		redraw: () => {
			state.settings.baseUrl = "https://saved.test/v1";
			redraw();
		},
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}
