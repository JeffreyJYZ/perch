// The pane is the only wiring: mount the group, render it from state and read it on Save.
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

test("Save carries both timeline values and a saved view re-renders them", async () => {
	const root = make("div");
	const previous = globalThis.document;
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = { documentElement, activeElement: null, createElement: (tag) => make(tag) };
	const state = {
		settings: {
			baseUrl: "https://x.test/v1",
			model: "m",
			theme: "dark",
			keyStored: false,
			mcpServers: [],
		},
	};
	const commands = [];
	let render = () => {};
	const ctx = {
		state,
		subscribe(fn) { render = fn; },
		command(name, payload) { commands.push([name, payload]); return Promise.resolve(); },
		async invoke(name) { return name === "model.list" ? [] : undefined; },
	};
	try {
		mount(root, ctx);
		expect(byAria(root, "Timeline width")).not.toBeNull();
		expect(byAria(root, "Timeline density")).not.toBeNull();
		expect(byAria(root, "Timeline width").value).toBe("standard");
		expect(byAria(root, "Timeline density").value).toBe("comfortable");
		byAria(root, "Timeline width").value = "wide";
		byAria(root, "Timeline density").value = "compact";
		root.children[0].fire("submit");
		await Bun.sleep(0);
		const save = commands.find(([name]) => name === "settings.save");
		expect(save?.[1].timelineWidth).toBe("wide");
		expect(save?.[1].density).toBe("compact");
		state.settings = { ...state.settings, timelineWidth: "wide", density: "compact" };
		render();
		expect(byAria(root, "Timeline width").value).toBe("wide");
		expect(byAria(root, "Timeline density").value).toBe("compact");
	} finally {
		globalThis.document = previous;
	}
});
