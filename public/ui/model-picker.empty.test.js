// The model picker's filter shares the palette's empty state and accent bar: a query
// that matches nothing says so, and the row the arrow keys sit on is the one marked.

import { expect, test } from "bun:test";
import { all, find, has, textOf } from "./test-dom.js";
import { NO_MATCH_HINT } from "./model-picker-rows.js";
import { harness } from "./model-picker.harness.js";

test("an unmatched filter echoes the query and carries one hint", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		await h.open();
		h.picker.input.value = "zzzz";
		h.picker.input.fire("input");
		expect(h.picker.rows()).toHaveLength(0);
		expect(textOf(find(h.host, "pick-none-copy"))).toBe('No models match "zzzz".');
		expect(textOf(find(h.host, "pick-none-hint"))).toBe(NO_MATCH_HINT);
	} finally {
		h.restore();
	}
});

test("a matching filter leaves no empty copy in the list", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		await h.open();
		h.picker.input.value = "acme";
		h.picker.input.fire("input");
		expect(h.picker.rows()).toHaveLength(1);
		expect(find(h.host, "pick-none")).toBeNull();
	} finally {
		h.restore();
	}
});

test("the selected model row carries the accent bar", async () => {
	const h = await harness([
		{ id: "acme/one", name: "One" },
		{ id: "acme/two", name: "Two" },
	]);
	try {
		await h.open();
		expect(has(h.picker.rows()[0], "pick-accent-bar")).toBe(true);
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(has(h.picker.rows()[0], "pick-accent-bar")).toBe(false);
		expect(has(h.picker.rows()[1], "pick-accent-bar")).toBe(true);
	} finally {
		h.restore();
	}
});

test("a favourite opens one Favorites head and is not repeated under Recent", async () => {
	const h = await harness([{ id: "acme/one", name: "One" }], {
		model: "acme/one",
		favoriteModels: ["acme/one"],
		recentModels: ["acme/one"],
	});
	try {
		await h.open();
		expect(all(h.host, "pick-section-label").map(textOf)).toEqual(["Favorites"]);
	} finally {
		h.restore();
	}
});
