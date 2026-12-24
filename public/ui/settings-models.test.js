import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { find, make, textOf } from "./test-dom.js";
import { MODELS_EMPTY, mountModels } from "./settings-models.js";

const ALL = ["a/model", "b/model", "c/model"];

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
	const walk = (node, pred) => pred(node) ? node : (node.children ?? []).reduce((a, k) => a || walk(k, pred), null);
	const byAria = (label) => walk(m.element, (n) => n.getAttribute?.("aria-label") === label);
	const selectEl = () => walk(m.element, (n) => n.tagName === "select");
	const inputEl = () => walk(m.element, (n) => n.tagName === "input" && n.type === "text");
	const rows = () =>
		m.element.children.find((n) => n.className === "model-enabled-list").children;
	return {
		m, state, commands, byAria, rows, select: selectEl, input: inputEl,
		render: () => m.render(state.settings),
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("a rendered enabled-model row puts the name before its checkbox, pushed to the row end by the sheet", () => {
	const h = harness({ model: "a/model" });
	try {
		h.render();
		const [row] = h.rows();
		expect(row.className).toBe("model-enabled-row");
		const [name, box] = row.children;
		expect(name.tagName).toBe("span");
		expect(name.textContent).toBe("a/model");
		expect(box.tagName).toBe("input");
		expect(box.type).toBe("checkbox");
		expect(box.getAttribute("aria-label")).toBe("Enable a/model");
		expect(box.checked).toBe(true);
		const css = readFileSync(new URL("./settings-rows-models.css", import.meta.url), "utf8");
		expect(css).toContain(".model-enabled-row input {");
		expect(css).toContain("margin-inline-start: auto;");
		expect(css).toContain("flex: 1 1 auto;");
		expect(css).toContain("padding-inline-end: var(--p-none);");
		expect(css).toContain(".model-enabled-row > span {");
	} finally {
		h.restore();
	}
});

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
		const select = h.select();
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
		const select = h.select();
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
		expect(h.input().parent).toBe(field);
	} finally {
		h.restore();
	}
	const full = harness();
	try {
		full.render();
		expect(full.input().hidden).toBe(true); // the select owns the slot
	} finally {
		full.restore();
	}
});

test("the model field keeps a visible label in both states", () => {
	const seeded = harness({ model: "a/model" });
	try {
		seeded.render();
		const select = seeded.select();
		expect(select.parent.tagName).toBe("label");
		expect(select.parent.children.find((n) => n.className === "field-label").textContent).toBe("Model id");
		expect(select.getAttribute("aria-label")).toBeUndefined();
	} finally { seeded.restore(); }
	const empty = harness({ model: "" }, []);
	try {
		empty.render();
		const input = empty.input();
		expect(input.parent.tagName).toBe("label");
		expect(input.parent.children.find((n) => n.className === "field-label").textContent).toBe("Model id");
		expect(input.getAttribute("aria-label")).toBeUndefined();
	} finally { empty.restore(); }
});

