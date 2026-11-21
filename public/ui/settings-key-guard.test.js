import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount } from "./settings.js";
import { HINT_ID, KEY_SAVED, NEED_KEY } from "./settings-key-guard.js";

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

// The commander turns model.pick into a picker open, which fetches model.list once;
// a successful settings.save publishes the saved settings on the state bus.
function harness({ keyStored = false, reply = [] } = {}) {
	const savedDocument = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = {
		documentElement,
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const ctx = {
		state: {
			settings: {
				baseUrl: "https://provider.test/v1",
				model: "provider/model",
				theme: "dark",
				keyStored,
			},
			models: [],
			get(key) { return this[key]; },
			set(key, value) { this[key] = value; },
		},
		subscribe() {},
		async invoke(name, args, options) {
			calls.push([name, args, options]);
			if (name !== "model.list") return undefined;
			if (reply instanceof Error) {
				options?.onFailure?.(`${name} refused: ${reply.message}`);
				return undefined;
			}
			return reply;
		},
		command(name, payload) {
			commands.push([name, payload]);
			if (name === "model.pick") {
				return ctx.invoke("model.list", {}, { quiet: true, onFailure: (s) => ctx.settingsNote?.(s) });
			}
			if (name === "settings.save") {
				if (typeof payload?.apiKey === "string") ctx.state.settings.keyStored = Boolean(payload.apiKey);
				return Promise.resolve({ ...ctx.state.settings, ...payload });
			}
			return Promise.resolve();
		},
	};
	const calls = [];
	const commands = [];
	mount(root, ctx);
	return {
		root,
		ctx,
		calls,
		commands,
		byAria: (label) => byAria(root, label),
		restore: () => { globalThis.document = savedDocument; },
	};
}

const flush = () => Bun.sleep(0);
const listed = (calls) => calls.filter(([name]) => name === "model.list");
const line = (h) => textOf(h.root.children[0].children.find((node) => node.className === "control-note"));

test("Choose with no stored key focuses the key input, draws one line, and never lists models", () => {
	const h = harness();
	try {
		const pick = h.byAria("Choose a model from the provider");
		const key = h.byAria("API key (write only)");
		expect(pick.disabled).toBeFalsy();
		expect(pick.getAttribute("aria-disabled") ?? null).toBeNull();
		expect(pick.getAttribute("aria-describedby")).toBe(HINT_ID);
		expect(textOf(find(h.root, "visually-hidden"))).toBe(NEED_KEY);
		pick.fire("click");
		expect(key.focused).toBe(true);
		expect(listed(h.calls)).toHaveLength(0);
		expect(line(h)).toBe(NEED_KEY);
	} finally {
		h.restore();
	}
});

test("a typed but unsaved key still lets Choose list models once", async () => {
	const h = harness();
	try {
		h.byAria("API key (write only)").value = "sk-typed";
		h.byAria("Choose a model from the provider").fire("click");
		await flush();
		expect(listed(h.calls)).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("Save key flips the guard so the next Choose lists models once", async () => {
	const h = harness();
	try {
		h.byAria("API key (write only)").value = "sk-new";
		h.byAria("Save API key").fire("click");
		await flush();
		expect(h.commands.find(([name]) => name === "settings.save")?.[1].apiKey).toBe("sk-new");
		expect(line(h)).toBe(KEY_SAVED);
		const pick = h.byAria("Choose a model from the provider");
		expect(pick.getAttribute("aria-describedby") ?? null).toBeNull();
		pick.fire("click");
		await flush();
		expect(listed(h.calls)).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a model.list refusal still lands on the pane line", async () => {
	const h = harness({ keyStored: true, reply: new Error("provider key is not set") });
	try {
		h.byAria("Choose a model from the provider").fire("click");
		await flush();
		expect(listed(h.calls)).toHaveLength(1);
		expect(line(h)).toBe("model.list refused: provider key is not set");
	} finally {
		h.restore();
	}
});
