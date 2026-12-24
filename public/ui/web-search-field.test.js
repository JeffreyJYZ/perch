// The Web search endpoint field: names what goes in it, stays editable, and
// states the built-in default before the exception.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { find, make } from "./test-dom.js";

const { mountWebSearch } = await import("./web-search-field.js");

let previous;
beforeEach(() => {
	previous = globalThis.document;
	globalThis.document = { createElement: make };
});
afterEach(() => {
	globalThis.document = previous;
});

function field() {
	const view = mountWebSearch();
	return { view, input: find(view.element, "field-input") };
}

test("the endpoint input names its URL shape and keeps an accessible name", () => {
	const { view, input } = field();
	expect(input.placeholder).toBe("https://search.example/v1");
	expect(input.getAttribute("aria-label")).toBe("Search endpoint");
	const label = find(view.element, "field-label");
	expect(label.textContent).toBe("Search endpoint");
	expect(label.htmlFor).toBe(input.id);
	expect(input.id).toBe("search-endpoint-input");
});

test("the endpoint input is editable, never disabled", () => {
	const { input } = field();
	expect(input.getAttribute("disabled")).toBeUndefined();
	expect(input.disabled ?? false).toBe(false);
});

test("the hint names the built-in default before the exception", () => {
	const { view } = field();
	const hint = find(view.element, "field-hint");
	expect(hint.textContent).toBe("Built-in search is used unless you set an endpoint here.");
	expect(hint.textContent.indexOf("Built-in")).toBeLessThan(hint.textContent.indexOf("unless"));
});

test("a saved endpoint renders back and reads trimmed", () => {
	const { view, input } = field();
	view.render({ searchEndpoint: "https://saved.test/api" });
	expect(input.value).toBe("https://saved.test/api");
	expect(view.read()).toBe("https://saved.test/api");
	input.value = "  https://new.test/api  ";
	expect(view.read()).toBe("https://new.test/api");
});
