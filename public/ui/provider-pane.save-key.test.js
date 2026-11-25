import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountProvider } from "./provider-pane.js";

function harness(answer = () => Promise.resolve()) {
	const savedDocument = globalThis.document;
	globalThis.document = {
		documentElement: make("html"),
		activeElement: null,
		createElement: make,
	};
	const commands = [];
	const ctx = {
		state: { settings: { baseUrl: "https://saved.test/v1", keyStored: false } },
		command(name, payload) {
			commands.push([name, payload]);
			return answer();
		},
		async invoke() { return []; },
	};
	const pane = mountProvider(ctx, () => {});
	pane.render(ctx.state.settings);
	const walk = (node, label) => {
		if (node.getAttribute?.("aria-label") === label) return node;
		for (const kid of node.children ?? []) {
			const hit = walk(kid, label);
			if (hit) return hit;
		}
		return null;
	};
	return {
		pane, commands,
		save: () => walk(pane.element, "Save API key"),
		key: () => walk(pane.element, "API key (write only)"),
		line: () => pane.element.children.at(-1),
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("Save key posts the key patch once beside Clear key", () => {
	const h = harness();
	try {
		expect(h.save()).not.toBeNull();
		expect(h.save().textContent).toBe("Save API key");
		h.key().value = "sk-one";
		h.save().fire("click");
		expect(h.commands).toEqual([
			["settings.save", { baseUrl: "https://saved.test/v1", apiKey: "sk-one" }],
		]);
	} finally {
		h.restore();
	}
});

test("an empty key saves nothing and shows one hint", () => {
	const h = harness();
	try {
		h.save().fire("click");
		expect(h.commands).toHaveLength(0);
		expect(h.line().textContent).toBe("Enter an API key, then choose Save API key.");
	} finally {
		h.restore();
	}
});

test("a refused key save lands on the pane's own line", async () => {
	const h = harness(() => Promise.reject(new Error("keychain denied")));
	try {
		h.key().value = "sk-bad";
		h.save().fire("click");
		await Bun.sleep(0);
		expect(h.line().textContent).toBe("Could not save the API key. keychain denied");
	} finally {
		h.restore();
	}
});
