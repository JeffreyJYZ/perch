// The first paint: one muted line on the theme canvas, inside the real grid, gone on
// mount. Source assertions plus one boot through the fake bridge; no launch, no cursor.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { themeBootScript } from "../../src/theme-seam.ts";
import { harness } from "./app.harness.js";
import { make } from "./test-dom.js";

const src = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const HTML = src("../index.html");
const BASE = src("../style.css");
const EXTRA = src("tokens-extra.css");
const BOOT_CSS = src("boot-shell.css");
const APP = src("app.js");

test("both themes paint the boot canvas from the blocking script", () => {
	for (const theme of ["dark", "light"]) {
		expect(themeBootScript(theme)).toContain(`setAttribute("data-theme", "${theme}")`);
	}
	// The boot line consumes the same canvas token the body consumes; the blocking
	// attribute selects the same token's value in both themes. No inline colour.
	expect(BASE).toContain("--bg-base: var(--p-base-canvas)");
	expect(BASE).toMatch(/body\s*\{[^}]*background:\s*var\(--bg-base\)/);
	expect(BOOT_CSS).toContain("background: var(--bg-base)");
	expect(BOOT_CSS).toContain("color: var(--text-faint)");
	expect(BASE).toContain("--text-faint: var(--p-base-text-faint)");
	expect(EXTRA).toMatch(/--p-base-canvas:\s*var\(--p-bg-canvas\)/);
	const light = EXTRA.slice(EXTRA.indexOf('[data-theme="light"]'));
	expect(light).toMatch(/--p-base-canvas:\s*var\(--p-bg-canvas\)/);
});

test("the boot shell lives in the app root and is removed, not hidden, on mount", async () => {
	const line = '<p id="boot-shell" class="boot-shell" aria-hidden="true">Waiting for session…</p>';
	expect(HTML).toContain(line);
	const root = HTML.indexOf('<div id="app"');
	const at = HTML.indexOf('id="boot-shell"');
	expect(at).toBeGreaterThan(root);
	expect(at).toBeLessThan(HTML.indexOf("<script", root));
	// No fade, no skeleton, no display trick: the node leaves the DOM.
	expect(BOOT_CSS).not.toMatch(/opacity|display:\s*none|animation|transition/);
	expect(APP).toContain('document.getElementById("boot-shell")?.remove()');

	globalThis.__PERCH_NO_BOOT__ = true;
	const { boot } = await import("./app.js");
	globalThis.__PERCH_NO_BOOT__ = false;
	const h = harness();
	const node = make("p");
	node.id = "boot-shell";
	node.className = "boot-shell";
	h.nodes["boot-shell"] = node;
	h.nodes.transcript.append(node);
	try {
		expect(node.parent).toBe(h.nodes.transcript);
		await boot();
		// The tiny harness keeps its id map after removal, so absence is read from the
		// tree itself (real DOM getElementById would answer null here).
		expect(node.parent).toBeNull();
		expect(h.nodes.transcript.children).not.toContain(node);
	} finally {
		h.restore();
	}
});

test("boot frame rail and composer use the mounted grid tokens", () => {
	const tokens = src("chrome-tokens.css");
	expect(tokens).toContain("--p-rail-width: 264px");
	expect(tokens).toContain("--p-composer-height: 112px");
	// The boot frame is the real shell: the same elements own these sizes before and
	// after mount. The boot sheet must not restate or override either geometry.
	expect(src("chrome.css")).toContain(
		"grid-template-columns: var(--p-rail-width) minmax(0, 1fr)",
	);
	expect(src("chrome-layout.css")).toContain(
		"grid-template-columns: var(--p-rail-width) minmax(0, 1fr) var(--p-pane-width)",
	);
	expect(src("chrome-composer.css")).toMatch(/\.app \.composer-root\s*\{[^}]*min-height:\s*var\(--p-composer-height\)/);
	const declarations = BOOT_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	expect(declarations).not.toMatch(/grid-template|composer|width|height/);
	// The transcript is a flex:1 scroll box in both frames, so removing one line
	// cannot move the composer.
	expect(src("transcript.css")).toMatch(/\.transcript\s*\{[^}]*flex:\s*1;/);
});
