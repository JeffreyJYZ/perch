// The Web search group: the saved endpoint and its hint render as described, and a
// save sends the endpoint trimmed, or empty so the store clears it.
import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { flush, harness } from "./settings.pane.harness.js";

test("Web search group shows the saved endpoint, its label and its hint", () => {
	const h = harness({ searchEndpoint: "https://saved.test/api" });
	try {
		const section = find(h.root, "web-search");
		expect(textOf(section)).toContain("Web search");
		expect(textOf(section)).toContain("Search endpoint");
		const field = h.byAria("Search endpoint");
		expect(field.value).toBe("https://saved.test/api");
		expect(field.getAttribute("aria-describedby")).toBe("search-endpoint-hint");
		expect(textOf(find(section, "field-hint"))).toBe(
			"Built-in search is used unless you set an endpoint here.",
		);
	} finally {
		h.restore();
	}
});

test("Save settings sends the search endpoint trimmed", async () => {
	const h = harness();
	try {
		h.byAria("Search endpoint").value = "  https://new.test/api  ";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].searchEndpoint).toBe("https://new.test/api");
	} finally {
		h.restore();
	}
});

test("an empty search endpoint is sent as empty so the store clears it", async () => {
	const h = harness({ searchEndpoint: "https://saved.test/api" });
	try {
		h.byAria("Search endpoint").value = "";
		h.form().fire("submit");
		await flush();
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].searchEndpoint).toBe("");
	} finally {
		h.restore();
	}
});
