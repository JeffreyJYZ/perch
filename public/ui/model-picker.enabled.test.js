import { expect, test } from "bun:test";
import { harness } from "./model-picker.harness.js";
import { textOf } from "./test-dom.js";

const models = [{ id: "a/model" }, { id: "b/model" }, { id: "off/model" }];
const rowFor = (picker, id) => picker.rows().find((row) => textOf(row).includes(id));

test("a disabled model is hidden with an empty query", async () => {
	const h = await harness(models, { enabledModels: ["a/model", "b/model"] });
	try {
		await h.open();
		expect(rowFor(h.picker, "off/model")).toBeUndefined();
		expect(h.picker.rows()).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("a disabled model stays reachable by typing its id, and still saves", async () => {
	const h = await harness(models, { enabledModels: ["a/model", "b/model"] });
	try {
		await h.open();
		expect(rowFor(h.picker, "off/model")).toBeUndefined();
		h.picker.input.value = "off/model";
		h.picker.input.fire("input");
		const row = rowFor(h.picker, "off/model");
		expect(row).toBeTruthy();
		row.click();
		expect(h.commands.at(-1)).toEqual([
			"settings.save",
			{ model: "off/model", recentModels: ["off/model"] },
		]);
	} finally {
		h.restore();
	}
});

test("an older settings file without enabledModels still shows every model", async () => {
	const h = await harness(models, { model: "a/model" });
	try {
		await h.open();
		for (const id of ["a/model", "b/model", "off/model"]) {
			expect(rowFor(h.picker, id)).toBeTruthy();
		}
		expect(h.picker.rows()).toHaveLength(3);
	} finally {
		h.restore();
	}
});

test("typing any id widens the list to that id only", async () => {
	const h = await harness(models, { enabledModels: ["a/model"] });
	try {
		await h.open();
		h.picker.input.value = "b/model";
		h.picker.input.fire("input");
		expect(rowFor(h.picker, "b/model")).toBeTruthy();
		expect(rowFor(h.picker, "a/model")).toBeUndefined();
	} finally {
		h.restore();
	}
});
