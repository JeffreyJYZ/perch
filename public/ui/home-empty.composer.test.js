// The composer on the empty home: no session means a visibly dead control that
// sends nothing, writes no note, and comes back the moment a session opens.

import { afterAll, beforeAll, expect, test } from "bun:test";
import { mount } from "./composer.js";
import { DISABLED_HINT, DISABLED_PLACEHOLDER, PLACEHOLDER } from "./composer-dom.js";
import { find, make, textOf } from "./test-dom.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

function harness(activeId = null) {
	const root = make("div");
	const sent = [];
	const listeners = new Set();
	const state = {
		turn: "idle",
		approval: null,
		activeId,
		get(key) {
			if (key === "activeId") return state.activeId;
			if (key === "settings") return { model: "acme/vision" };
			if (key === "models") return [];
			return undefined;
		},
	};
	const ctx = {
		state,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command(name, args) {
			sent.push({ name, args });
		},
	};
	mount(root, ctx);
	return {
		root,
		sent,
		state,
		setActive(id) {
			state.activeId = id;
			for (const fn of [...listeners]) fn(["activeId"]);
		},
	};
}

test("no session: the field says so and Send is disabled", () => {
	const h = harness(null);
	const input = find(h.root, "composer-input");
	expect(input.disabled).toBe(true);
	expect(input.placeholder).toBe(DISABLED_PLACEHOLDER);
	const send = find(h.root, "composer-send");
	expect(send.disabled).toBe(true);
	expect(send.classList.contains("is-disabled")).toBe(true);
	expect(find(h.root, "composer").classList.contains("composer-off")).toBe(true);
});

test("the blocking reason is the placeholder, with no hint node in the bar", () => {
	const h = harness(null);
	const reason = find(h.root, "composer-reason");
	expect(textOf(reason)).toBe(DISABLED_HINT);
	expect(find(h.root, "composer-input").placeholder).toBe(DISABLED_PLACEHOLDER);
	expect(find(h.root, "composer-input").placeholder).toMatch(/write|session/i);
	expect(find(h.root, "composer-hint")).toBeNull();
});

test("empty draft: disabled Send keeps an aria-describedby reason", () => {
	const h = harness("s1");
	const send = find(h.root, "composer-send");
	const reason = find(h.root, "composer-reason");
	expect(send.disabled).toBe(true);
	expect(send.getAttribute("aria-describedby")).toBe("composer-reason");
	expect(textOf(reason)).toMatch(/write something|attach/i);
	const input = find(h.root, "composer-input");
	expect(input.placeholder).toBe(PLACEHOLDER);
	input.value = "hello";
	input.fire("input");
	expect(send.disabled).toBe(false);
	expect(send.getAttribute("aria-describedby")).toBeUndefined();
	expect(textOf(reason)).toBe("");
});

test("a submit with no session sends nothing and writes no error note", () => {
	const h = harness(null);
	find(h.root, "composer-input").value = "hello";
	find(h.root, "composer").fire("submit");
	expect(h.sent).toEqual([]);
	expect(textOf(find(h.root, "control-note"))).toBe("");
});

test("disabled Send cannot fire even when a click reaches it", () => {
	const h = harness(null);
	find(h.root, "composer-input").value = "hello";
	find(h.root, "composer-send").click();
	expect(h.sent).toEqual([]);
	expect(textOf(find(h.root, "control-note"))).toBe("");
});

test("Escape and / do nothing while disabled", () => {
	const h = harness(null);
	const input = find(h.root, "composer-input");
	input.value = "keep me";
	input.fire("keydown", { key: "Escape" });
	expect(input.value).toBe("keep me");
	expect(textOf(find(h.root, "control-note"))).toBe("");
	input.fire("keydown", { key: "/" });
	expect(h.sent).toEqual([]);
	expect(textOf(find(h.root, "control-note"))).toBe("");
});

test("the disabled Send takes the muted tonal class from stylesheet", async () => {
	const css = await Bun.file(new URL("./composer.css", import.meta.url)).text();
	expect(css).toContain(".composer-send.is-disabled {");
	expect(css).toContain("background: var(--bg-layer)");
});

test("opening a session enables the composer and restores its normal copy", () => {
	const h = harness(null);
	h.setActive("s1");
	const input = find(h.root, "composer-input");
	expect(input.disabled).toBe(false);
	expect(input.placeholder).toBe(PLACEHOLDER);
	expect(find(h.root, "composer-send").classList.contains("is-disabled")).toBe(false);
	expect(textOf(find(h.root, "composer-reason"))).toMatch(/write something|attach/i);
	expect(find(h.root, "composer").classList.contains("composer-off")).toBe(false);
	input.value = "hello";
	input.fire("input");
	expect(find(h.root, "composer-send").disabled).toBe(false);
	find(h.root, "composer").fire("submit");
	expect(h.sent[0]).toEqual({ name: "prompt.send", args: { id: "s1", text: "hello" } });
});
