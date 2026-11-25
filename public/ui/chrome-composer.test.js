// Wave 93d — composer chrome: tokenized box, dead state, model chip, keyboard class.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make, has } from "./test-dom.js";
import { buildComposer, setDisabled } from "./composer-dom.js";
import { isNavKey, mountFocusClass } from "./chrome-focus.js";
import { mountStatus } from "./status.js";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const COMPOSER = css("./chrome-composer.css");
const PAGE = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("chrome links load after tokens and after every base sheet", () => {
	const hrefs = [...PAGE.matchAll(/href="([^"]+\.css)"/g)].map((m) => m[1]);
	expect(hrefs[0]).toBe("/ui/tokens.css");
	expect(hrefs.slice(-8)).toEqual([
		"/ui/chrome-tokens.css",
		"/ui/chrome.css",
		"/ui/chrome-rail.css",
		"/ui/chrome-composer.css",
		"/ui/chrome-layout.css",
		"/ui/chrome-refusal.css",
		"/ui/chrome-empty.css",
		"/ui/wave111-skin.css",
	]);
	expect(PAGE).toContain('<button id="composer-model" class="composer-model is-empty"');
});

test("composer box, meta row and primary action all come from tokens", () => {
	const box = rule(COMPOSER, ".app .composer");
	expect(box).toContain("min-height: var(--p-composer-box-height)");
	expect(box).toContain("border: var(--p-hairline) solid var(--p-line)");
	expect(rule(COMPOSER, ".app .composer:focus-within")).toContain("border-color: var(--p-accent)");
	const foot = rule(COMPOSER, ".app .composer-foot");
	expect(foot).toContain("min-height: var(--p-composer-meta-height)");
	expect(rule(COMPOSER, ".app button.composer-send.primary")).toContain(
		"background: var(--p-accent)",
	);
	expect(rule(COMPOSER, ".app .activity-chip")).toContain("color: var(--p-warning)");
});

test("disabled composer carries the classes the override targets", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
	try {
		const parts = buildComposer(make("div"));
		expect(has(parts.form, "composer-off")).toBe(false);
		setDisabled(parts, true);
		expect(has(parts.form, "composer-off")).toBe(true);
		expect(has(parts.send, "is-disabled")).toBe(true);
		expect(parts.ta.disabled).toBe(true);
		const ruleText = rule(
			COMPOSER,
			".app .composer-send.is-disabled, .app .composer-send:disabled",
		);
		expect(ruleText).toContain("opacity: var(--p-disabled-opacity)");
		setDisabled(parts, false);
		expect(has(parts.form, "composer-off")).toBe(false);
	} finally {
		globalThis.document = saved;
	}
});

test("model chip follows settings and marks the unknown state", () => {
	const saved = globalThis.document;
	const chip = make("button");
	chip.className = "composer-model is-empty";
	const label = make("span");
	const nodes = { app: make("div"), "composer-model": chip, "composer-model-label": label };
	globalThis.document = {
		getElementById: (id) => nodes[id] ?? null,
		addEventListener() {},
		removeEventListener() {},
	};
	let listener;
	const settings = { model: "acme/v4" };
	const ctx = {
		state: { get(key) { return key === "settings" ? settings : undefined; } },
		subscribe(fn) { listener = fn; },
	};
	try {
		mountStatus(ctx);
		expect(label.textContent).toBe("v4");
		expect(chip.title).toBe("acme/v4");
		expect(chip.getAttribute("aria-label")).toBe("Current model: acme/v4");
		expect(has(chip, "is-empty")).toBe(false);
		settings.model = "";
		listener(["settings"]);
		expect(label.textContent).toBe("No model selected");
		expect(has(chip, "is-empty")).toBe(true);
	} finally {
		globalThis.document = saved;
	}
});

test("keyboard navigation adds the focus class and a pointer removes it", () => {
	expect(isNavKey("Tab")).toBe(true);
	expect(isNavKey("ArrowDown")).toBe(true);
	expect(isNavKey("a")).toBe(false);
	const listeners = {};
	const app = make("div");
	const doc = {
		getElementById: (id) => (id === "app" ? app : null),
		addEventListener(type, fn) { listeners[type] = fn; },
		removeEventListener(type) { delete listeners[type]; },
	};
	const stop = mountFocusClass(doc);
	listeners.keydown({ key: "Tab" });
	expect(has(app, "is-focus-visible")).toBe(true);
	listeners.pointerdown();
	expect(has(app, "is-focus-visible")).toBe(false);
	stop();
	expect(listeners.keydown).toBeUndefined();
});
