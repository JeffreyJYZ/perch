import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountProvider } from "./provider-pane.js";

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
	globalThis.document = {
		documentElement: make("html"),
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const commands = [];
	const ctx = {
		state: {
			settings: {
				baseUrl: "https://saved.test/v1",
				model: "a/model",
				theme: "dark",
				keyStored: false,
				...settings,
			},
		},
		command(name, payload) {
			commands.push([name, payload]);
			return Promise.resolve();
		},
		async invoke() {
			return [];
		},
	};
	const pane = mountProvider(ctx, () => {});
	pane.render(ctx.state.settings);
	return {
		pane,
		commands,
		aria: (label) => byAria(pane.element, label),
		restore: () => { globalThis.document = savedDocument; },
	};
}

const TWO = {
	providers: [
		{ name: "Default", baseUrl: "https://saved.test/v1" },
		{ name: "Work", baseUrl: "https://work.test/v1" },
	],
	activeProvider: "Default",
};

test("the select lists providers, marks the active one and disables Remove on the last", () => {
	const h = harness();
	try {
		const select = h.aria("Provider");
		expect(select).not.toBeNull();
		expect(select.children.map((o) => o.value)).toEqual(["Default"]);
		expect(select.value).toBe("Default");
		expect(h.aria("Remove provider").disabled).toBe(true);
	} finally {
		h.restore();
	}
});

test("switching saves only the active name, never a key", () => {
	const h = harness(TWO);
	try {
		const select = h.aria("Provider");
		expect(select.children.map((o) => o.value)).toEqual(["Default", "Work"]);
		select.value = "Work";
		select.fire("change");
		expect(h.commands).toEqual([["settings.save", { activeProvider: "Work" }]]);
		expect("apiKey" in h.commands[0][1]).toBe(false);
	} finally {
		h.restore();
	}
});

test("Add asks for a name and URL and writes the extended list", () => {
	const h = harness(TWO);
	try {
		expect(h.aria("New provider name")).not.toBeNull();
		h.aria("Add provider").fire("click");
		h.aria("New provider name").value = "Lab";
		h.aria("New provider base URL").value = "https://lab.test/v1";
		h.aria("Save new provider").fire("click");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save[1].providers).toEqual([
			{ name: "Default", baseUrl: "https://saved.test/v1" },
			{ name: "Work", baseUrl: "https://work.test/v1" },
			{ name: "Lab", baseUrl: "https://lab.test/v1" },
		]);
		expect(save[1].activeProvider).toBe("Lab");
		expect("apiKey" in save[1]).toBe(false);
	} finally {
		h.restore();
	}
});

test("an empty add name or URL refuses without a save", () => {
	const h = harness(TWO);
	try {
		h.aria("Add provider").fire("click");
		h.aria("New provider name").value = "Lab";
		h.aria("Save new provider").fire("click");
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Remove drops the active provider and switches to the first", () => {
	const h = harness({ ...TWO, activeProvider: "Work" });
	try {
		h.aria("Remove provider").fire("click");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save[1].providers).toEqual([{ name: "Default", baseUrl: "https://saved.test/v1" }]);
		expect(save[1].activeProvider).toBe("Default");
	} finally {
		h.restore();
	}
});

test("Remove on a single provider refuses locally", () => {
	const h = harness();
	try {
		h.aria("Remove provider").fire("click");
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});
