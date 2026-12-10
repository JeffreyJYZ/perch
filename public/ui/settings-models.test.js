import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { find, make, textOf } from "./test-dom.js";
import { MODELS_EMPTY, mountModels } from "./settings-models.js";

const ALL = ["a/model", "b/model", "c/model"];
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function harness(settings = { model: "a/model" }, models = ALL) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
	const state = {
		settings,
		models,
		get: (key) => (key === "models" ? models : undefined),
	};
	const commands = [];
	const ctx = { state, command: (...args) => commands.push(args) };
	const m = mountModels(ctx);
	const byAria = (label) => {
		const walk = (node) => {
			if (node.getAttribute?.("aria-label") === label) return node;
			for (const kid of node.children ?? []) {
				const hit = walk(kid);
				if (hit) return hit;
			}
			return null;
		};
		return walk(m.element);
	};
	const rows = () =>
		m.element.children.find((n) => n.className === "model-enabled-list").children;
	return {
		m, state, commands, byAria, rows,
		render: () => m.render(state.settings),
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("a legacy settings file without enabledModels shows every model", () => {
	const h = harness({ model: "a/model" });
	try {
		h.render();
		expect(h.m.readEnabled()).toBeNull(); // null means every model is enabled
		expect(h.rows()).toHaveLength(3);
		for (const id of ALL) expect(h.byAria(`Enable ${id}`).checked).toBe(true);
	} finally {
		h.restore();
	}
});

test("a disabled model leaves the pickers but a typed id brings it back", () => {
	const h = harness({ model: "a/model", enabledModels: ["a/model", "b/model"] });
	try {
		h.render();
		const select = h.byAria("Model");
		expect(select.children.map((option) => option.value)).toEqual(["a/model", "b/model"]);
		expect(h.byAria("Enable c/model").checked).toBe(false);
		const filter = h.byAria("Filter models");
		filter.value = "c/model";
		filter.fire("input");
		const box = h.byAria("Enable c/model");
		expect(box).not.toBeNull();
		expect(box.checked).toBe(false);
		box.checked = true;
		box.fire("change");
		expect(h.m.readEnabled()).toContain("c/model");
	} finally {
		h.restore();
	}
});

test("the model dropdown lists only enabled ids and an empty filter shows all rows", () => {
	const h = harness({ model: "a/model", enabledModels: ["a/model"] });
	try {
		h.render();
		const select = h.byAria("Model");
		expect(select.children.map((option) => option.value)).toEqual(["a/model"]);
		expect(h.rows()).toHaveLength(3);
		const filter = h.byAria("Filter models");
		filter.value = "b/";
		filter.fire("input");
		expect(h.rows()).toHaveLength(1);
		filter.value = "";
		filter.fire("input");
		expect(h.rows()).toHaveLength(3);
	} finally {
		h.restore();
	}
});

test("a missing model list is a refusal, not a silent save", () => {
	const h = harness({ model: "a/model" }, null);
	try {
		h.render();
		expect(h.m.refusal()).toBe(true);
		expect(h.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("an empty list states what is missing and where to fill it", () => {
	const h = harness({ model: "" }, []);
	try {
		h.render();
		const copy = find(h.m.element, "settings-empty");
		expect(copy).not.toBeNull();
		expect(copy.hidden).toBe(false);
		expect(textOf(copy)).toBe(MODELS_EMPTY);
		expect(h.rows()).toHaveLength(0);
		const blocks = h.m.element.children.filter((node) => !node.hidden);
		expect(blocks.at(-1)).toBe(copy); // head, filter, copy: no block after the sentence
	} finally {
		h.restore();
	}
});

test("the filter is disabled over an empty list and live once an id exists", () => {
	const empty = harness({ model: "" }, []);
	try {
		empty.render();
		expect(empty.byAria("Filter models").disabled).toBe(true);
		expect(find(empty.m.element, "settings-empty").hidden).toBe(false);
	} finally {
		empty.restore();
	}
	const full = harness();
	try {
		full.render();
		expect(full.byAria("Filter models").disabled).toBe(false);
		expect(find(full.m.element, "settings-empty").hidden).toBe(true);
	} finally {
		full.restore();
	}
});

test("the free-text model id is an editable field with a visible label", () => {
	const h = harness({ model: "" }, []);
	try {
		h.render();
		const field = find(h.m.element, "model-id");
		expect(field).not.toBeNull();
		expect(field.tagName).toBe("label");
		expect(field.hidden).toBe(false);
		expect(textOf(field)).toBe("Model id");
		expect(find(field, "field-input")).toBe(h.byAria("Model id"));
	} finally {
		h.restore();
	}
	const full = harness();
	try {
		full.render();
		expect(find(full.m.element, "model-id").hidden).toBe(true); // the select owns the slot
	} finally {
		full.restore();
	}
});

test("the empty card is head plus copy, with no fixed height", () => {
	const h = harness({ model: "" }, []);
	try {
		h.render();
		const copy = find(h.m.element, "settings-empty");
		// The empty list contributes no rows and the sentence is the last block.
		const blocks = h.m.element.children.filter(
			(node) => !node.hidden && node.className !== "model-enabled-list",
		);
		expect(blocks.at(-1)).toBe(copy);
		expect(h.rows()).toHaveLength(0);
		// The box is the sum of its flow children: neither the copy nor the card
		// declares a height, so nothing is reserved under the sentence.
		const rows = read("./settings-empty.css");
		const copyRule = block(
			rows,
			"#settings .settings .settings-models > .settings-empty,\n#settings .settings .settings-worktrees > .settings-empty",
		);
		expect(copyRule).not.toMatch(/(?:^|[;{])\s*(?:min-)?height\s*:/);
		const card = block(
			read("./settings-wave103.css"),
			"#settings .settings > :not(.settings-index):not(.control-note):not(button)",
		);
		expect(card).not.toMatch(/(?:^|[;{])\s*(?:min-)?height\s*:/);
	} finally {
		h.restore();
	}
});

test("the empty-state sheet is linked after the row sheet", () => {
	const page = read("../index.html");
	expect(page).toContain('href="/ui/settings-empty.css"');
	expect(page.indexOf("settings-rows.css")).toBeLessThan(page.indexOf("settings-empty.css"));
});
