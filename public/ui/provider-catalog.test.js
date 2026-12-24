import { expect, test } from "bun:test";
import { PROVIDER_CATALOG, presetUrl } from "./provider-catalog.js";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

const URL_PRESETS = PROVIDER_CATALOG.filter((p) => p.url !== null);

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

function harness(settings = {}) {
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
			keyStored: true,
			...settings,
		},
		error: undefined,
	};
	const commands = [];
	const calls = [];
	const ctx = {
		state,
		subscribe() {},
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
		byAria: (label) => byAria(root, label),
		form: () => root.children[0],
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

const flush = () => Bun.sleep(0);

test("the catalogue lists four URL presets plus Custom with no URL", () => {
	expect(URL_PRESETS).toEqual([
		{ label: "OpenRouter", url: "https://openrouter.ai/api/v1" },
		{ label: "OpenAI", url: "https://api.openai.com/v1" },
		{ label: "Ollama", url: "http://127.0.0.1:11434/v1" },
		{ label: "LM Studio", url: "http://127.0.0.1:1234/v1" },
	]);
	expect(presetUrl("Custom")).toBeNull();
	expect(presetUrl("unknown")).toBeNull();
});

test("each preset fills the exact URL and makes no save call", () => {
	const h = harness();
	try {
		for (const [label, url] of [
			["OpenRouter", "https://openrouter.ai/api/v1"],
			["OpenAI", "https://api.openai.com/v1"],
			["Ollama", "http://127.0.0.1:11434/v1"],
			["LM Studio", "http://127.0.0.1:1234/v1"],
		]) {
			h.byAria(`Fill base URL with ${label}`).fire("click");
			expect(h.byAria("Base URL").value).toBe(url);
		}
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Custom focuses the field and changes nothing", () => {
	const h = harness();
	try {
		const base = h.byAria("Base URL");
		const before = base.value;
		h.byAria("Type a custom base URL").fire("click");
		expect(base.value).toBe(before);
		expect(base.focused).toBe(true);
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a preset never reads the stored key into the DOM or into the save payload", async () => {
	const h = harness();
	try {
		const key = h.byAria("API key (write only)");
		expect(key.value).toBe("");
		expect(key.placeholder).toBe("Paste a new API key to replace it");
		h.byAria("Fill base URL with OpenRouter").fire("click");
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save).toBeDefined();
		expect(save[1].baseUrl).toBe("https://openrouter.ai/api/v1");
		expect("apiKey" in save[1]).toBe(false);
	} finally {
		h.restore();
	}
});
