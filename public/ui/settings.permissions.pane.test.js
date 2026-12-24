import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

function harness(settings = {}) {
	const saved = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style = { setProperty() {} };
	globalThis.document = { documentElement, activeElement: null, createElement: (tag) => make(tag) };
	const state = {
		settings: {
			baseUrl: "https://x.test/v1",
			model: "p/m",
			theme: "dark",
			keyStored: false,
			...settings,
		},
	};
	const commands = [];
	const ctx = {
		state,
		subscribe() {},
		command(name, payload) {
			commands.push([name, payload]);
			return Promise.resolve();
		},
	};
	mount(root, ctx);
	return {
		commands,
		byAria: (label) => byAria(root, label),
		form: () => root.children[0],
		restore: () => {
			globalThis.document = saved;
		},
	};
}

const flush = () => Bun.sleep(0);

test("the pane offers three auto-approve modes and the saved comma list", () => {
	const h = harness({ permissions: { autoApprove: "readOnly", alwaysAllowed: ["bash", "write"] } });
	try {
		const mode = h.byAria("Auto-approve mode");
		expect(mode).not.toBeNull();
		expect(mode.children.map((option) => option.value)).toEqual(["off", "readOnly", "all"]);
		expect(mode.value).toBe("readOnly");
		expect(h.byAria("Always-allowed tools").value).toBe("bash, write");
	} finally {
		h.restore();
	}
});

test("with no saved block the pane shows off and an empty list", () => {
	const h = harness();
	try {
		expect(h.byAria("Auto-approve mode").value).toBe("off");
		expect(h.byAria("Always-allowed tools").value).toBe("");
	} finally {
		h.restore();
	}
});

test("save sends the comma list as trimmed names through settings.save", async () => {
	const h = harness();
	try {
		h.byAria("Auto-approve mode").value = "all";
		h.byAria("Always-allowed tools").value = " bash, write , ";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].permissions).toEqual({ autoApprove: "all", alwaysAllowed: ["bash", "write"] });
	} finally {
		h.restore();
	}
});
