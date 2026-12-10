import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount } from "./settings.js";

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

function harness(settings = {}, reply = []) {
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

const flush = () => Bun.sleep(0);

test("a preset chip fills Base URL without saving or checking", () => {
	const h = harness();
	try {
		for (const label of ["Fill base URL with OpenRouter", "Fill base URL with OpenAI", "Fill base URL with Ollama", "Fill base URL with LM Studio"]) {
			expect(h.byAria(label)).not.toBeNull();
		}
		h.byAria("Fill base URL with OpenRouter").fire("click");
		expect(h.byAria("Base URL").value).toBe("https://openrouter.ai/api/v1");
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Check calls model.list and draws the backend's model count in the pane", async () => {
	const h = harness({}, [{ id: "a" }, { id: "b" }, { id: "c" }]);
	try {
		const check = h.byAria("Check provider connection with saved settings");
		check.fire("click");
		expect(check.textContent).toBe("Checking…");
		expect(check.disabled).toBe(true);
		await flush();
		expect(textOf(find(h.root, "check-line"))).toBe("3 models available.");
		expect(h.calls[0]?.[0]).toBe("model.list");
		expect(h.calls[0]?.[2].quiet).toBe(true); // never a note, never the banner
		expect(check.textContent).toBe("Check");
		expect(check.disabled).toBe(false);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a refused check draws the exact sentence on the pane line only", async () => {
	const h = harness({}, new Error("provider key is not set"));
	try {
		h.byAria("Check provider connection with saved settings").fire("click");
		await flush();
		expect(textOf(find(h.root, "check-line"))).toBe("model.list refused: provider key is not set");
		expect(h.state.error).toBeUndefined();
		expect(h.notes).toHaveLength(0);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("an empty key field after keyStored leaves the stored key alone", async () => {
	const h = harness({ keyStored: true });
	try {
		const key = h.byAria("API key (write only)");
		expect(key.placeholder).toBe("API key stored");
		key.value = "";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save).toBeDefined();
		expect("apiKey" in save[1]).toBe(false);
	} finally {
		h.restore();
	}
});

test("Clear key stores an empty key only after a second press", async () => {
	const h = harness({ keyStored: true });
	try {
		const clear = h.byAria("Clear stored API key");
		clear.fire("click");
		expect(clear.textContent).toBe("Press again to clear");
		expect(h.commands).toHaveLength(0);
		clear.fire("click");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].apiKey).toBe("");
		expect(clear.textContent).toBe("Clear API key");
	} finally {
		h.restore();
	}
});

test("Web search group shows the saved endpoint, its label and its hint", () => {
	const h = harness({ searchEndpoint: "https://saved.test/api" });
	try {
		const section = find(h.root, "web-search");
		expect(textOf(section)).toContain("Web search");
		expect(textOf(section)).toContain("Search endpoint");
		const field = h.byAria("Search endpoint");
		expect(field.value).toBe("https://saved.test/api");
		expect(field.getAttribute("aria-describedby")).toBe("search-endpoint-hint");
		expect(textOf(find(section, "field-hint"))).toBe(
			"Built-in search is used unless you set an endpoint here.",
		);
	} finally {
		h.restore();
	}
});

test("Save settings sends the search endpoint trimmed", async () => {
	const h = harness();
	try {
		h.byAria("Search endpoint").value = "  https://new.test/api  ";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].searchEndpoint).toBe("https://new.test/api");
	} finally {
		h.restore();
	}
});

test("an empty search endpoint is sent as empty so the store clears it", async () => {
	const h = harness({ searchEndpoint: "https://saved.test/api" });
	try {
		h.byAria("Search endpoint").value = "";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].searchEndpoint).toBe("");
	} finally {
		h.restore();
	}
});

test("Save settings carries the accent chosen in the appearance pane", async () => {
	const h = harness({ accent: "green" });
	try {
		h.byAria("Teal").fire("click");
		h.form().fire("submit");
		await flush();
		const saves = h.commands.filter(([name]) => name === "settings.save");
		expect(saves.at(-1)?.[1].accent).toBe("teal");
	} finally {
		h.restore();
	}
});
