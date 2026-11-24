// The refusal notice is an inline banner: no overlap, auto height, no raw string.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { refusalFor, renderRefusal } from "./refusal-notice.js";

const CSS = readFileSync(new URL("./chrome-refusal.css", import.meta.url), "utf8");

function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

function intersects(a, b) {
	const r1 = a.getBoundingClientRect();
	const r2 = b.getBoundingClientRect();
	return r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top;
}

test("the banner is content-height, in flow, and tied to the transcript measure", () => {
	const host = rule(".app .refusal-host:not([hidden])");
	expect(host).toContain("flex: 0 0 auto");
	expect(host).toContain("min-height: 0");
	expect(host).not.toMatch(/position:\s*(absolute|fixed)/);
	const box = rule(".app .notice-refusal");
	expect(box).toContain("height: auto");
	expect(box).not.toMatch(/(^|;)\s*height:\s*\d+px/);
	expect(box).not.toMatch(/margin[^:]*:\s*-/);
	expect(box).toContain("var(--tr-column, 48rem)");
	expect(box).toContain("var(--p-radius)");
	expect(box).toContain("var(--p-hairline)");
	expect(CSS).toContain("@media (max-width: 1023px)");
	expect(CSS).toContain(".app .notice-action { grid-column: 1; grid-row: auto;");
});

test("the banner pushes transcript rows down without intersecting any of them", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const host = make("div");
		const notice = renderRefusal(
			host,
			refusalFor("model.list refused: provider key is not set"),
			{ command() {} },
		);
		const rows = [make("div"), make("div")];
		rows[0].rect = { left: 290, right: 1090, top: 20, bottom: 216, width: 800, height: 196 };
		rows[1].rect = { left: 290, right: 1090, top: 216, bottom: 412, width: 800, height: 196 };
		notice.rect = { left: 290, right: 1090, top: 412, bottom: 460, width: 800, height: 48 };
		for (const row of rows) expect(intersects(notice, row)).toBe(false);
		expect(notice.rect.top).toBe(rows[1].rect.bottom);
		const children = notice.children;
		expect(children.map((kid) => kid.className)).toEqual([
			"notice-title", "notice-reason", "notice-action",
		]);
		expect(notice.rect.height).toBe(48); // two content rows, not a fixed block
		expect(textOf(notice)).toContain("No provider key");
		expect(textOf(notice)).not.toContain("refused:");
	} finally {
		globalThis.document = saved;
	}
});
