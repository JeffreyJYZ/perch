import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { EMPTY_LINE } from "./model-picker.js";
import { harness } from "./model-picker.harness.js";

test("the list comes from the backend's own model.list answer, never a hardcoded one", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		await h.open();
		expect(h.wire).toContainEqual(["model.list", {}]);
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
		expect(textOf(h.host)).not.toContain("z-ai/glm");
	} finally {
		h.restore();
	}
});

test("the current model is marked and Enter saves the chosen id exactly once", async () => {
	const h = await harness([
		{ id: "z-ai/glm", name: "GLM" },
		{ id: "openai/gpt", name: "GPT" },
	]);
	try {
		await h.open();
		expect(h.picker.rows()[0].getAttribute("aria-selected")).toBe("true");
		expect(textOf(h.picker.rows()[0])).toContain("current");
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(h.picker.rows()[1].getAttribute("aria-selected")).toBe("true");
		h.picker.input.fire("keydown", { key: "Enter" });
		expect(h.commands).toEqual([["settings.save", { model: "openai/gpt", recentModels: ["openai/gpt"] }]]);
		expect(h.picker.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.modelButton);
	} finally {
		h.restore();
	}
});

test("a refused call draws a designed notice, never the raw sentence", async () => {
	const h = await harness(new Error("provider key is not set"));
	try {
		await h.open();
		expect(textOf(find(h.host, "p-dialog-title"))).toBe("Choose a model");
		expect(find(h.host, "pick-input")).toBeTruthy();
		expect(textOf(find(h.host, "pick-notice-title"))).toBe("No API key");
		expect(textOf(find(h.host, "pick-notice-reason"))).toBe("provider key is not set");
		expect(textOf(h.host)).not.toContain("refused:");
		expect(h.picker.rows()).toHaveLength(0);
		expect(find(h.host, "pick-notice").parent).toBe(find(h.host, "pick-list"));
		find(h.host, "pick-notice-action").fire("click");
		expect(h.commands).toContainEqual(["settings.open", { section: "models" }]);
	} finally {
		h.restore();
	}
});

// Rendered-element assertions: the button element, its accessible name (from
// its contents, there is no aria-label), and its click handler come from the
// harness DOM. text-decoration-line has no computed-style source in this DOM;
// that half is asserted from the sheet rule in model-picker.skin.test.js.
test("Retry is a rendered button that keeps its name and re-runs model.list on click", async () => {
	const h = await harness((call) =>
		call === 0 ? new Error("provider key is not set") : [{ id: "acme/only", name: "Only" }],
	);
	try {
		await h.open();
		const retry = find(h.host, "pick-retry");
		expect(retry).toBeTruthy();
		expect(retry.tagName).toBe("button");
		expect(retry.type).toBe("button");
		expect(retry.textContent).toBe("Retry");
		expect(retry.getAttribute("aria-label")).toBeUndefined();
		expect(retry.listeners.click).toHaveLength(1);
		retry.fire("click");
		await Bun.sleep(0);
		expect(h.wire.filter(([name]) => name === "model.list")).toHaveLength(2);
		expect(h.picker.rows()).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a refusal is also handed to the settings pane line", async () => {
	const h = await harness(new Error("provider key is not set"));
	try {
		const pane = [];
		h.ctx.settingsNote = (text) => pane.push(text);
		await h.open();
		expect(pane).toEqual(["model.list refused: provider key is not set"]);
		expect(textOf(find(h.host, "pick-notice-title"))).toBe("No API key");
		expect(textOf(find(h.host, "pick-notice-reason"))).toBe("provider key is not set");
	} finally {
		h.restore();
	}
});

test("an empty answer draws exactly the one empty-list line", async () => {
	const h = await harness([]);
	try {
		await h.open();
		expect(textOf(find(h.host, "pick-list"))).toBe(EMPTY_LINE);
		expect(h.picker.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Esc closes without saving and returns focus to the opener", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		h.doc.activeElement = h.modelButton;
		await h.open();
		expect(h.doc.activeElement).toBe(h.picker.input);
		h.picker.input.fire("keydown", { key: "Escape" });
		expect(h.picker.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.modelButton);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a literal filter narrows the provider ids", async () => {
	const h = await harness([
		{ id: "acme/only", name: "Only" },
		{ id: "other/model", name: "Other" },
	]);
	try {
		await h.open();
		h.picker.input.value = "ACME/";
		h.picker.input.fire("input");
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
	} finally {
		h.restore();
	}
});
