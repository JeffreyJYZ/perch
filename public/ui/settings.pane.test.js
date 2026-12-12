// The provider connection row and the API key controls: preset chips fill without
// saving, Check reports the backend's model count, and the key field respects a
// stored key.
import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { flush, harness } from "./settings.pane.harness.js";

test("a preset chip fills Base URL without saving or checking", () => {
	const h = harness();
	try {
		for (const label of ["Fill base URL with OpenRouter", "Fill base URL with OpenAI", "Fill base URL with Ollama", "Fill base URL with LM Studio"]) {
			expect(h.byAria(label)).not.toBeNull();
		}
		h.byAria("Fill base URL with OpenRouter").fire("click");
		expect(h.byAria("Base URL").value).toBe("https://openrouter.ai/api/v1");
		expect(h.commands).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Check calls model.list and draws the backend's model count in the pane", async () => {
	const h = harness({}, [{ id: "a" }, { id: "b" }, { id: "c" }]);
	try {
		const check = h.byAria("Check provider connection with saved settings");
		check.fire("click");
		expect(check.textContent).toBe("Checking…");
		expect(check.disabled).toBe(true);
		await flush();
		expect(textOf(find(h.root, "check-line"))).toBe("3 models available.");
		expect(h.calls[0]?.[0]).toBe("model.list");
		expect(h.calls[0]?.[2].quiet).toBe(true); // never a note, never the banner
		expect(check.textContent).toBe("Check");
		expect(check.disabled).toBe(false);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a refused check draws the exact sentence on the pane line only", async () => {
	const h = harness({}, new Error("provider key is not set"));
	try {
		h.byAria("Check provider connection with saved settings").fire("click");
		await flush();
		expect(textOf(find(h.root, "check-line"))).toBe("model.list refused: provider key is not set");
		expect(h.state.error).toBeUndefined();
		expect(h.notes).toHaveLength(0);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("an empty key field after keyStored leaves the stored key alone", async () => {
	const h = harness({ keyStored: true });
	try {
		const key = h.byAria("API key (write only)");
		expect(key.placeholder).toBe("Paste a new API key to replace it");
		key.value = "";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save).toBeDefined();
		expect("apiKey" in save[1]).toBe(false);
	} finally {
		h.restore();
	}
});

test("Clear key stores an empty key only after a second press", async () => {
	const h = harness({ keyStored: true });
	try {
		const clear = h.byAria("Clear stored API key");
		clear.fire("click");
		expect(clear.textContent).toBe("Press again to clear");
		expect(h.commands).toHaveLength(0);
		clear.fire("click");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].apiKey).toBe("");
		expect(clear.textContent).toBe("Clear API key");
	} finally {
		h.restore();
	}
});
