// Wave 93i preview/browser skin: designed refusal, frame states, tab strip and
// one stable stylesheet link across two mounts.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { panesHarness } from "./panes2.harness.js";
import { renderPreview, renderTabs, refusalCopy, STYLE_HREF, STYLE_ID } from "./preview-skin.js";

const CSS = readFileSync(new URL("./preview.css", import.meta.url), "utf8");

test("two preview mounts leave one id'd stylesheet link", () => {
	const h = panesHarness();
	try {
		renderPreview(h.root, { url: "https://example.com" });
		renderTabs(h.root, [{ label: "Review", active: true }]);
		expect(h.links().length).toBe(1);
		expect(h.links()[0].id).toBe(STYLE_ID);
		expect(h.links()[0].getAttribute("href")).toBe(STYLE_HREF);
	} finally {
		h.restore();
	}
});

test("a refusal shows a designed reason, one next step and one action", () => {
	const h = panesHarness();
	try {
		renderPreview(h.root, { refusal: "preview-failed", url: "https://example.com" });
		const box = find(h.root, "pv-refusal");
		expect(box).not.toBeNull();
		expect(textOf(box)).toContain("The preview panel refused to open.");
		expect(textOf(box)).toContain("Check the address, then try again.");
		expect(all(box, "pv-refusal-action")).toHaveLength(1);
		expect(textOf(find(box, "pv-refusal-action"))).toBe("Try again");
		expect(find(box, "pv-refusal-reason").dataset.code).toBe("preview-failed");
		expect(textOf(box)).not.toContain("preview-failed");
	} finally {
		h.restore();
	}
});

test("an unknown refusal code still yields copy, not raw error text", () => {
	const [reason, next] = refusalCopy("weird-code-42");
	expect(reason).toBe("The preview could not be shown.");
	expect(next).toContain("try again");
});

test("empty and loading states are drawn, not blank", () => {
	const h = panesHarness();
	try {
		renderPreview(h.root, {});
		expect(find(h.root, "pv-empty")).not.toBeNull();
		expect(textOf(h.root)).toContain("No preview open.");
		renderPreview(h.root, { loading: true, url: "https://example.com" });
		expect(find(h.root, "pv-loading")).not.toBeNull();
		expect(textOf(h.root)).toContain("Loading preview");
		expect(find(h.root, "pv-frame-head")).not.toBeNull();
	} finally {
		h.restore();
	}
});

test("the hosting tab strip marks one active tab", () => {
	const h = panesHarness();
	try {
		renderTabs(h.root, [
			{ label: "Review", active: false },
			{ label: "Terminal", active: true },
		]);
		const strip = find(h.root, "tab-strip");
		expect(strip.getAttribute("role")).toBe("tablist");
		expect(all(strip, "pv-tab")).toHaveLength(2);
		expect(all(strip, "tab").filter((node) => node.getAttribute("aria-selected") === "true")).toHaveLength(1);
		expect(textOf(strip)).toContain("Terminal");
	} finally {
		h.restore();
	}
});

test("preview stylesheet is token-only and the refusal is a designed state", () => {
	expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(CSS).not.toMatch(/\d+px\b/);
	expect(CSS).not.toMatch(/box-shadow|text-shadow/);
	expect(CSS).toContain(".pv-refusal-action {");
	expect(CSS).toContain("var(--p-danger-soft)");
	expect(CSS).toContain(".pv-tabs .pv-tab[aria-selected=\"true\"]::after");
});
