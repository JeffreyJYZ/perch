// The provider catalogue row is a set of actions that fill the Base URL field, never a
// selection: every chip names the verb it performs, no chip carries a selected state, and
// the sheet keeps its edge dashed so five equal boxes cannot read as a segmented control.
// The choice lives in the provider select above, which a fill never touches.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { PROVIDER_CATALOG } from "./provider-catalog.js";
import { mount } from "./settings.js";
import { all, find, make, textOf } from "./test-dom.js";

const SHEET = readFileSync(new URL("./provider-pane.css", import.meta.url), "utf8");
const PAGE = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const SELECTED = ["role", "aria-pressed", "aria-checked", "aria-current", "aria-selected"];

function harness(settings = {}) {
	const savedDocument = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = { documentElement, activeElement: null, createElement: (tag) => make(tag) };
	const state = {
		settings: { baseUrl: "https://saved.test/v1", model: "saved/model", theme: "dark", keyStored: true, ...settings },
		error: undefined,
	};
	const commands = [];
	const calls = [];
	let redraw = () => {};
	const ctx = {
		state,
		subscribe(fn) {
			redraw = fn;
		},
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
		chips: () => all(root, "preset-chip"),
		note: () => textOf(find(root, "preset-note")),
		field: () => all(root, "field-input").find((node) => node.getAttribute("aria-label") === "Base URL"),
		redraw: () => {
			state.settings.baseUrl = "https://saved.test/v1";
			redraw();
		},
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("every chip names the action it performs and the provider it fills", () => {
	const h = harness();
	try {
		const chips = h.chips();
		expect(chips).toHaveLength(PROVIDER_CATALOG.length);
		for (const preset of PROVIDER_CATALOG) {
			const chip = chips.find((node) => node.textContent === preset.label);
			expect(chip).toBeDefined();
			const name = chip.getAttribute("aria-label");
			expect(name).toMatch(/^(Fill|Type)\b/); // a verb first, never a bare provider name
			expect(name.length).toBeGreaterThan(preset.label.length); // the verb is an addition
			if (preset.url) expect(name).toBe(`Fill base URL with ${preset.label}`);
			else expect(name).toBe("Type a custom base URL");
		}
	} finally {
		h.restore();
	}
});

test("no chip reads as a selected member of a set", () => {
	const h = harness();
	try {
		const group = find(h.root, "field-presets");
		expect(group.getAttribute("role")).toBe("group");
		expect(group.getAttribute("aria-label")).toBe("Fill base URL from a provider");
		for (const chip of h.chips()) {
			for (const attr of SELECTED) expect(chip.getAttribute(attr)).toBeUndefined();
			expect(chip.tagName).toBe("button");
			expect(chip.type).toBe("button");
		}
	} finally {
		h.restore();
	}
});

test("a chip fills the field and says so, and marks nothing", () => {
	const h = harness();
	try {
		const chip = h.chips().find((node) => node.textContent === "OpenRouter");
		chip.fire("click");
		expect(h.field().value).toBe("https://openrouter.ai/api/v1");
		expect(h.note()).toContain("OpenRouter");
		expect(h.note()).toContain("Save settings");
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
		h.chips()
			.find((node) => node.textContent === "Ollama")
			.fire("click");
		for (const node of h.chips()) {
			for (const attr of SELECTED) expect(node.getAttribute(attr)).toBeUndefined();
		}
	} finally {
		h.restore();
	}
});

test("Custom asks for a typed endpoint, changes nothing and selects nothing", () => {
	const h = harness();
	try {
		const field = h.field();
		const before = field.value;
		h.chips()
			.find((node) => node.textContent === "Custom")
			.fire("click");
		expect(field.value).toBe(before);
		expect(field.focused).toBe(true);
		expect(h.note()).toContain("Type your own endpoint");
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("the next render returns the field to the saved URL and clears the notice", () => {
	const h = harness();
	try {
		h.chips()
			.find((node) => node.textContent === "LM Studio")
			.fire("click");
		expect(h.field().value).toBe("http://127.0.0.1:1234/v1");
		h.redraw();
		expect(h.field().value).toBe("https://saved.test/v1");
		expect(h.note()).toBe("");
	} finally {
		h.restore();
	}
});

test("the sheet dashes the edge and steps on press, and the page loads it after the rows", () => {
	const rule = SHEET.slice(SHEET.indexOf("#settings .settings .preset-chip {"));
	expect(rule).toContain("border-style: dashed");
	expect(rule).toContain("background: var(--p-none)");
	expect(SHEET).toContain("#settings .settings .preset-chip:hover,\n#settings .settings .preset-chip:active");
	expect(SHEET).toContain("transform: translateY(1px)");
	expect(SHEET).not.toMatch(/#[0-9a-f]{3}/i);
	const rows = PAGE.indexOf('href="/ui/settings-rows.css"');
	const own = PAGE.indexOf('href="/ui/provider-pane.css"');
	expect(rows).toBeGreaterThan(0);
	expect(own).toBeGreaterThan(rows); // wins the chip's border shorthand in the rows sheet
});
