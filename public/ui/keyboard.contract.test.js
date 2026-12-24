// Pure unit half of the walkthrough. No page and no pointer: markup, sheet wiring,
// disabled-send announcement and the focus-within contract behind row actions.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make, textNode } from "./test-dom.js";
import { buildComposer, setDisabled } from "./composer-dom.js";
import { sendReason } from "./composer-reasons.js";
import { mountKeyboardSheet } from "./keyboard-sheet.js";
import { screenActions } from "../../src/screens.ts";

const source = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const HTML = source("../index.html");
const ACTIONS_CSS = source("transcript-actions.css");
const FOCUS_CSS = source("chrome-composer.css");

function withDoc(fn) {
	const saved = globalThis.document;
	const doc = { createElement: make, createTextNode: textNode, body: make("body"), getElementById: () => null };
	globalThis.document = doc;
	try { fn(doc); } finally { globalThis.document = saved; }
}

test("the shipped markup keeps the composer order and exposes the model button", () => {
	const chip = HTML.match(/<button id="composer-model"[^>]*>/)?.[0] ?? "";
	expect(chip).toContain('aria-label="Current model"');
	expect(chip).toContain('aria-haspopup="dialog"');
	const prompt = HTML.indexOf('id="prompt"');
	expect(HTML.indexOf('id="composer-model"')).toBeGreaterThan(prompt);
	expect(HTML.indexOf('id="send"')).toBeGreaterThan(HTML.indexOf('id="composer-model"'));
	expect(FOCUS_CSS).toContain(".app .composer-model:focus-visible");
});

test("disabled Send is skipped consistently and its reason is announced", () => {
	withDoc(() => {
		const root = make("div");
		const parts = buildComposer(root);
		setDisabled(parts, true, "Choose a model to write…");
		expect(parts.ta.disabled).toBe(true);
		expect(parts.ta.placeholder).toBe("Choose a model to write…");
		expect(parts.ta.getAttribute("aria-describedby")).toBe("composer-reason");
		expect(parts.reason.textContent).toBe("Choose a model to write…");
		expect(parts.send.classList.contains("is-disabled")).toBe(true);
		expect(parts.send.getAttribute("aria-describedby")).toBe("composer-reason");
		setDisabled(parts, false);
		expect(parts.ta.disabled).toBe(false);
		expect(parts.ta.getAttribute("aria-describedby")).toBeUndefined();
		expect(parts.send.getAttribute("aria-describedby")).toBeUndefined();
		expect(parts.reason.textContent).toBe("");
	});
});

test("every disabled Send path supplies a spoken reason", () => {
	const quiet = { noSession: false, noModel: false, waiting: false, loading: false, empty: false };
	for (const path of [
		{ noSession: true }, { noModel: true }, { waiting: true }, { loading: true }, { empty: true },
	]) {
		expect(sendReason({ ...quiet, ...path }), JSON.stringify(path)).toBeTruthy();
	}
	expect(sendReason(quiet)).toBeNull();
});

test("the keyboard sheet makes the chip an activator and rows focusable", () => {
	withDoc(() => {
		const chip = make("span");
		const commands = [];
		mountKeyboardSheet({ command: (name) => commands.push(name) }, chip);
		expect(Number(chip.getAttribute("tabindex"))).toBe(0);
		expect(chip.getAttribute("role")).toBe("button");
		chip.fire("keydown", { key: "Enter" });
		expect(commands).toEqual(["model.pick"]);
		chip.fire("keydown", { key: " " });
		expect(commands).toEqual(["model.pick", "model.pick"]);
		chip.fire("keydown", { key: "ArrowDown" });
		expect(commands).toHaveLength(2);
	});
});

test("row actions stay out of the tab order until focus enters the row", () => {
	expect(ACTIONS_CSS).toContain(".tr-item:focus-within > .tr-actions");
	expect(ACTIONS_CSS).toMatch(/visibility:\s*hidden/);
	expect(ACTIONS_CSS).toContain(".tr-action:focus-visible");
	expect(source("keyboard-sheet.js")).toContain('setAttribute("tabindex", "0")');
});

test("the walkthrough seam parks a usable model without touching product secrets", () => {
	expect(screenActions("keyboard", "/w")).toEqual([
		{ action: "settings.save", args: { model: "walk/model" } },
	]);
});

test("overlay sheets own modal focus and Escape dismissal", () => {
	for (const [file, marker] of [
		["shortcuts-dialog.js", "dialog.showModal()"],
		["digest-dialog.js", "dialog.showModal()"],
		["notes.js", "dialog.showModal()"],
		["file-quick-open.js", "showModal"],
		["session-details.js", "showModal"],
	]) {
		expect(source(file), `${file} must use a native modal`).toContain(marker);
	}
	// The chooser is the exception: a div panel on the shared overlay recipe so
	// window.capture can photograph it like the palette and quick-open.
	expect(source("project-picker.js")).toContain("createOverlay");
	expect(source("project-picker.js")).not.toContain("showModal");
});
