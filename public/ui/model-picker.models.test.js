// Wave 43 models lane: recents and favorites live above the full list, which
// stays visible. All assertions are on the recorded settings.save commands.

import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { FAVORITE_LABEL, RECENT_LABEL } from "./model-picker.js";
import { harness } from "./model-picker.harness.js";

const models = [
	{ id: "z-ai/glm" },
	{ id: "openai/gpt" },
	{ id: "acme/only" },
	{ id: "new/model" },
];
const rowFor = (picker, id) => picker.rows().find((row) => textOf(row).includes(id));

test("choosing a model saves it and pushes it to recents, newest first", async () => {
	const h = await harness(models, { model: "z-ai/glm", recentModels: ["acme/only", "z-ai/glm"] });
	try {
		await h.open();
		rowFor(h.picker, "openai/gpt").click();
		expect(h.commands.at(-1)).toEqual([
			"settings.save",
			{ model: "openai/gpt", recentModels: ["openai/gpt", "acme/only", "z-ai/glm"] },
		]);
	} finally {
		h.restore();
	}
});

test("recents cap at three and a repeat choice never duplicates the entry", async () => {
	const h = await harness(models, {
		model: "z-ai/glm",
		recentModels: ["z-ai/glm", "acme/only", "openai/gpt"],
	});
	try {
		await h.open();
		rowFor(h.picker, "new/model").click();
		expect(h.commands.at(-1)[1].recentModels).toEqual(["new/model", "z-ai/glm", "acme/only"]);
		h.picker.close();
		await h.open();
		rowFor(h.picker, "z-ai/glm").click();
		// The duplicate choice moves the existing id to the front once, never twice.
		expect(h.commands.at(-1)[1].recentModels.filter((id) => id === "z-ai/glm")).toHaveLength(1);
		expect(h.commands.at(-1)[1].recentModels).toEqual(["z-ai/glm", "new/model", "acme/only"]);
	} finally {
		h.restore();
	}
});

test("favorites and recents render above the full list without hiding it", async () => {
	const h = await harness(models, {
		model: "z-ai/glm",
		favoriteModels: ["openai/gpt"],
		recentModels: ["acme/only"],
	});
	try {
		await h.open();
		const text = textOf(find(h.host, "pick-list"));
		expect(text.indexOf(FAVORITE_LABEL)).toBeLessThan(text.indexOf(RECENT_LABEL));
		expect(text.indexOf(RECENT_LABEL)).toBeLessThan(text.indexOf("z-ai/glm"));
		for (const id of ["z-ai/glm", "openai/gpt", "acme/only", "new/model"]) {
			expect(rowFor(h.picker, id)).toBeTruthy();
		}
		// one favorite row, one recent row, four full-list rows
		expect(h.picker.rows()).toHaveLength(6);
	} finally {
		h.restore();
	}
});

test("starring adds a favorite under its label; unstarring removes it after reopen", async () => {
	const h = await harness(models);
	try {
		await h.open();
		rowFor(h.picker, "openai/gpt").children[0].click();
		expect(h.commands.at(-1)).toEqual(["settings.save", { favoriteModels: ["openai/gpt"] }]);
		h.picker.close();
		await h.open();
		expect(textOf(find(h.host, "pick-list"))).toContain(FAVORITE_LABEL);
		const starred = rowFor(h.picker, "openai/gpt");
		expect(starred.children[0].getAttribute("aria-pressed")).toBe("true");
		starred.children[0].click();
		expect(h.commands.at(-1)).toEqual(["settings.save", { favoriteModels: [] }]);
		h.picker.close();
		await h.open();
		expect(textOf(find(h.host, "pick-list"))).not.toContain(FAVORITE_LABEL);
	} finally {
		h.restore();
	}
});

test("a star click selects no model and closes nothing", async () => {
	const h = await harness(models);
	try {
		await h.open();
		rowFor(h.picker, "acme/only").children[0].click();
		expect(h.picker.isOpen()).toBe(true);
		expect(h.commands.every(([name]) => name === "settings.save")).toBe(true);
		expect(h.commands.some(([, payload]) => "model" in payload)).toBe(false);
	} finally {
		h.restore();
	}
});
