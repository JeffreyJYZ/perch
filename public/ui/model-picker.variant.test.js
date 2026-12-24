import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { harness } from "./model-picker.harness.js";
import { textOf } from "./test-dom.js";

const models = [{ id: "z-ai/glm" }, { id: "openai/gpt" }];

test("no variant saved rests on Medium without saving anything", async () => {
	const h = await harness(models);
	try {
		await h.open();
		expect(h.picker.variant.buttons.map((button) => button.textContent)).toEqual([
			"Low",
			"Medium",
			"High",
		]);
		const pressed = h.picker.variant.buttons.filter(
			(button) => button.getAttribute("aria-pressed") === "true",
		);
		expect(pressed.map((button) => button.textContent)).toEqual(["Medium"]);
		expect(h.picker.variant.variant()).toBe(null);
		expect(textOf(h.picker.rows()[0])).not.toContain("MEDIUM");
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a stored HIGH is pressed and named beside the current model", async () => {
	const h = await harness(models, { model: "z-ai/glm", variant: "high" });
	try {
		await h.open();
		const high = h.picker.variant.buttons[2];
		expect(high.getAttribute("aria-pressed")).toBe("true");
		expect(textOf(h.picker.rows()[0])).toContain("HIGH");
		expect(textOf(h.picker.rows()[1])).not.toContain("HIGH");
	} finally {
		h.restore();
	}
});

test("choosing HIGH saves exactly the variant and paints the row", async () => {
	const h = await harness(models);
	try {
		await h.open();
		h.picker.variant.buttons[2].fire("click");
		expect(h.commands).toEqual([["settings.save", { variant: "high" }]]);
		expect(h.picker.variant.variant()).toBe("high");
		expect(h.picker.variant.buttons[2].getAttribute("aria-pressed")).toBe("true");
		expect(textOf(h.picker.rows()[0])).toContain("HIGH");
	} finally {
		h.restore();
	}
});

test("reopening after a save keeps HIGH pressed even though state.settings is stale", async () => {
	const h = await harness(models);
	try {
		await h.open();
		h.picker.variant.buttons[2].fire("click");
		h.picker.close();
		await h.open();
		expect(h.picker.variant.buttons[2].getAttribute("aria-pressed")).toBe("true");
		expect(textOf(h.picker.rows()[0])).toContain("HIGH");
	} finally {
		h.restore();
	}
});

test("the variant row is one tab stop: Tab from the filter enters it, Tab returns", async () => {
	const h = await harness(models);
	try {
		await h.open();
		h.picker.input.fire("keydown", { key: "Tab" });
		expect(h.doc.activeElement).toBe(h.picker.variant.buttons[0]);
		h.picker.variant.buttons[0].fire("keydown", { key: "Tab" });
		expect(h.doc.activeElement).toBe(h.picker.input);
	} finally {
		h.restore();
	}
});

test("ArrowRight moves focus inside the row without saving anything", async () => {
	const h = await harness(models);
	try {
		await h.open();
		h.picker.variant.buttons[0].fire("keydown", { key: "ArrowRight" });
		expect(h.doc.activeElement).toBe(h.picker.variant.buttons[1]);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("the segmented control has one selected segment, sentence case and one height", async () => {
	const h = await harness(models, { model: "z-ai/glm", variant: "high" });
	try {
		await h.open();
		const pressed = h.picker.variant.buttons.filter(
			(button) => button.getAttribute("aria-pressed") === "true",
		);
		expect(pressed.map((button) => button.textContent)).toEqual(["High"]);
		const css = readFileSync(new URL("./model-picker.css", import.meta.url), "utf8");
		const at = css.indexOf(".pick-variant-btn {");
		const block = css.slice(at, css.indexOf("}", at));
		expect(block).toContain("min-height: var(--p-row-sm)");
		expect(block).toContain("border: 0");
		expect(block).not.toContain("text-transform");
	} finally {
		h.restore();
	}
});
