import { expect, test, afterEach, beforeEach } from "bun:test";
import { make } from "./test-dom.js";

const root = make("html");
root.style.setProperty = () => {};
root.lang = "";
root.dir = "";
const stub = { documentElement: root, createElement: make, activeElement: null };
const previous = globalThis.document;
globalThis.document = stub;
globalThis.MutationObserver = class { observe() {} };
Object.defineProperty(globalThis, "navigator", { value: { language: "en-US" }, configurable: true, writable: true });
globalThis.window = {};

const { setLocale } = await import("./theme.js");
const { mountLocale } = await import("./settings-locale.js");
globalThis.document = previous;

let saved;
beforeEach(() => {
	saved = globalThis.document;
	globalThis.document = stub;
});
afterEach(() => {
	globalThis.document = saved;
});

function reset() {
	root.lang = "";
	root.dir = "";
	globalThis.navigator.language = "en-US";
}

test("العربية sets dir=rtl and lang=ar on the document element", () => {
	reset();
	setLocale("ar");
	expect(root.dir).toBe("rtl");
	expect(root.lang).toBe("ar");
});

test("English and 中文 are left-to-right", () => {
	reset();
	setLocale("en");
	expect(root.lang).toBe("en");
	expect(root.dir).toBe("ltr");
	setLocale("zh");
	expect(root.lang).toBe("zh");
	expect(root.dir).toBe("ltr");
});

test("Auto restores the navigator value instead of the last saved locale", () => {
	reset();
	setLocale("ar");
	expect(root.dir).toBe("rtl");
	globalThis.navigator.language = "en-GB";
	setLocale("auto");
	expect(root.lang).toBe("en-GB");
	expect(root.dir).toBe("ltr");
	globalThis.navigator.language = "ar-SA";
	setLocale("auto");
	expect(root.lang).toBe("ar-SA");
	expect(root.dir).toBe("rtl");
});

test("the Language select offers all four options and reads the saved value", () => {
	reset();
	const field = mountLocale();
	field.render({ locale: "ar" });
	const select = field.element.children[1];
	expect(select.getAttribute("aria-label")).toBe("Language");
	expect(select.children.map((option) => option.value)).toEqual(["auto", "en", "zh", "ar"]);
	expect(select.children.map((option) => option.textContent)).toEqual([
		"Auto", "English", "中文", "العربية",
	]);
	expect(field.read()).toBe("ar");
	field.render({});
	expect(field.read()).toBe("auto");
});

test("the Language label is the card head above the select, not a wrapper", () => {
	// A label that contains its own control paints its head hairline under the
	// control, so the card head and the select are siblings and the label points
	// at the select by id.
	reset();
	const field = mountLocale();
	const [label, select] = field.element.children;
	expect(label.tagName).toBe("label");
	expect(label.className).toBe("field-label");
	expect(label.children).toHaveLength(0);
	expect(select.tagName).toBe("select");
	expect(select.className).toBe("field-input");
	expect(select.id).toBe("settings-locale");
	expect(label.getAttribute("for")).toBe("settings-locale");
});
