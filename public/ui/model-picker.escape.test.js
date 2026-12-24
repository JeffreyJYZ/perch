import { expect, test } from "bun:test";
import { harness } from "./model-picker.harness.js";

const MODELS = [{ id: "a/model" }, { id: "b/model" }];

test("Escape from a focused row closes the picker and returns focus to the model control", async () => {
	const h = await harness(MODELS);
	try {
		await h.open();
		const row = h.picker.rows()[1];
		row.focus();
		expect(h.doc.activeElement).toBe(row);
		row.fire("keydown", { key: "Escape" });
		expect(h.picker.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.modelButton);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Escape after arrowing to a row closes without saving", async () => {
	const h = await harness(MODELS);
	try {
		await h.open();
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(h.picker.rows()[1].getAttribute("aria-selected")).toBe("true");
		h.picker.rows()[1].fire("keydown", { key: "Escape" });
		expect(h.picker.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.modelButton);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Escape while the picker is closed does nothing", async () => {
	const h = await harness(MODELS);
	try {
		await h.open();
		const row = h.picker.rows()[0];
		h.picker.close();
		row.fire("keydown", { key: "Escape" });
		h.picker.input.fire("keydown", { key: "Escape" });
		expect(h.picker.isOpen()).toBe(false);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});
