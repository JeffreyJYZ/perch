import { expect, test } from "bun:test";
import { mount } from "./composer.js";
import { HISTORY_KEY } from "./prompt-history.js";
import { find, make } from "./test-dom.js";

function harness() {
	const prevDoc = globalThis.document;
	const prevLS = globalThis.localStorage;
	const data = new Map();
	globalThis.document = { createElement: make };
	globalThis.localStorage = {
		getItem: (k) => (data.has(k) ? data.get(k) : null),
		setItem: (k, v) => data.set(k, String(v)),
	};
	const root = make("div");
	const commands = [];
	const ctx = {
		state: {
			turn: "idle",
			approval: null,
			activeId: "s1",
			get: (k) =>
				({
					activeId: "s1",
					sessions: [{ id: "s1", worktree: "/work" }],
					settings: { model: "acme/vision" },
					models: [],
					queue: [],
				})[k],
			set() {},
		},
		subscribe() {},
		command(name, args) {
			commands.push({ name, args });
			return Promise.resolve({});
		},
	};
	mount(root, ctx);
	return {
		root,
		data,
		commands,
		ta: find(root, "composer-input"),
		form: find(root, "composer"),
		restore() {
			globalThis.document = prevDoc;
			globalThis.localStorage = prevLS;
		},
	};
}

test("only a real prompt.send is recorded; a snippet insert or /ask never is", () => {
	const h = harness();
	try {
		const saved = () => JSON.parse(h.data.get(HISTORY_KEY) ?? "{}")["/work"] ?? [];
		h.ta.value = "snippet text";
		h.ta.fire("input");
		h.ta.value = "";
		h.ta.fire("input");
		expect(saved()).toEqual([]);
		h.ta.value = "/ask";
		h.ta.fire("input");
		h.ta.fire("keydown", { key: "Enter" });
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.commands.some((c) => c.name === "command.run")).toBe(true);
		expect(h.commands.some((c) => c.name === "prompt.send")).toBe(false);
		expect(saved()).toEqual([]);
		h.ta.value = "a real prompt";
		h.ta.fire("input");
		h.form.fire("submit");
		expect(h.commands.some((c) => c.name === "prompt.send")).toBe(true);
		expect(saved()).toEqual(["a real prompt"]);
	} finally {
		h.restore();
	}
});
