// Shared harness for the model-picker unit tests. No DOM library, no network:
// a tiny document and a recording context, so a save is an observable command.

import { make } from "./test-dom.js";
import { mount as mountModelPicker } from "./model-picker.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { invoke } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

export async function harness(models, settings = { model: "z-ai/glm" }) {
	// `models` may be a per-call function: a promise keeps model.list pending so a
	// test can observe the pending row, and a later answer can resolve a Retry.
	let calls = 0;
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	const prompt = node("textarea");
	const modelButton = node("button");
	modelButton.id = "composer-model";
	doc = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) =>
			id === "prompt" ? prompt : id === "composer-model" ? modelButton : null,
	};
	globalThis.document = doc;
	const wire = [];
	globalThis.window = {
		crust: {
			invoke: async (name, command, _args) => {
				if (typeof command === "string") throw new Error(`app.${command}`);
				wire.push([name, command ?? {}]);
				if (name === "model.list") {
					const answer = typeof models === "function" ? models(calls++) : models;
					if (answer instanceof Error) throw answer;
					return answer;
				}
				return undefined;
			},
		},
	};
	const commands = [];
	const ctx = {
		invoke,
		state: { get: (key) => (key === "settings" ? settings : undefined) },
		command: (name, payload) => {
			commands.push([name, payload]);
			return Promise.resolve();
		},
	};
	const host = node("div");
	const picker = mountModelPicker(host, ctx);
	return {
		doc,
		host,
		picker,
		prompt,
		modelButton,
		wire,
		commands,
		ctx,
		open: async () => {
			picker.open();
			await Bun.sleep(0);
		},
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}
