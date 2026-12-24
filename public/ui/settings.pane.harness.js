import { make } from "./test-dom.js";
import { mount } from "./settings.js";

export function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

export function harness(settings = {}, reply = []) {
	const savedDocument = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = {
		documentElement,
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const state = {
		settings: {
			baseUrl: "https://saved.test/v1",
			model: "saved/model",
			theme: "dark",
			keyStored: false,
			...settings,
		},
		error: undefined,
	};
	const commands = [];
	const calls = [];
	const notes = [];
	const ctx = {
		state,
		subscribe() {},
		command(name, payload) {
			commands.push([name, payload]);
			return Promise.resolve();
		},
		async invoke(name, args, options) {
			calls.push([name, args, options]);
			if (name !== "model.list") return undefined;
			if (reply instanceof Error) {
				const sentence = `${name} refused: ${reply.message}`;
				if (options?.quiet) {
					options.onFailure?.(sentence);
					return undefined;
				}
				state.error = sentence;
				notes.push(sentence);
				return undefined;
			}
			return reply;
		},
	};
	mount(root, ctx);
	return {
		root,
		state,
		commands,
		calls,
		notes,
		byAria: (label) => byAria(root, label),
		form: () => root.children[0],
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

export const flush = () => Bun.sleep(0);
