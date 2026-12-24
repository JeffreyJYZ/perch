// A fresh browser viewport is a designed empty state, never a grey box.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { harness, RECT_A } from "./browser-pane.harness.js";
import { DEFAULT_URL } from "./browser-pane.js";
import { buildHost } from "./browser-pane.dom.js";
import { paint } from "./browser-pane.status.js";

const LOADING_STATUS = "Loading github.com\u2026";

/** Wait for the state under test, never a fixed number of event-loop turns. */
async function waitForStatus(node, expected, timeoutMs = 1000) {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const seen = textOf(node);
		if (seen === expected) return;
		if (Date.now() >= deadline) {
			throw new Error(
				`status never became ${JSON.stringify(expected)} within ${timeoutMs}ms; saw ${JSON.stringify(seen)}`,
			);
		}
		await Bun.sleep(1);
	}
}

test("empty viewport shows copy and one action that loads the preview URL", () => {
	const h = harness({ url: DEFAULT_URL });
	try {
		const went = [];
		const view = buildHost(h.doc, {
			initialUrl: DEFAULT_URL, origins: [], onGo: () => went.push("go"),
			onClose() {}, onRetry() {},
		});
		view.input.value = "";
		paint(view, "empty", { hideSurface: true });
		expect(view.empty.hidden).toBe(false);
		expect(textOf(view.empty)).toContain("No page loaded yet. Enter an address to load a page.");
		expect(all(view.empty, "browser-empty-action")).toHaveLength(1);
		const action = find(view.empty, "browser-empty-action");
		expect(textOf(action)).toBe("Load preview URL");
		action.click();
		expect(view.input.value).toBe(DEFAULT_URL);
		expect(went).toEqual(["go"]);
	} finally {
		h.restore();
	}
});

test("the webview layer is designed when the native view is not attached", () => {
	const h = harness();
	try {
		const view = buildHost(h.doc, {
			initialUrl: DEFAULT_URL, origins: [], onGo() {}, onClose() {}, onRetry() {},
		});
		paint(view, "ready", { host: "github.com", attached: false });
		expect(view.placeholder.hidden).toBe(true);
		expect(view.status.textContent).toBe("Loaded in the native view");
		expect(textOf(view.placeholderName)).toBe("github.com");
		expect(textOf(view.placeholderCopy)).toBe("Loaded in the native view");
		paint(view, "ready", { host: "github.com", attached: true });
		expect(view.placeholder.hidden).toBe(true);
		expect(view.status.textContent).toBe("");
	} finally {
		h.restore();
	}
});

test("the dock fills its slot with no banner gap", () => {
	const css = readFileSync(new URL("./browser-pane.css", import.meta.url), "utf8");
	const rule = css.slice(css.indexOf(".browser-pane {"), css.indexOf("}", css.indexOf(".browser-pane {")));
	expect(rule).toContain("flex: 0 0 auto");
	expect(rule).toContain("margin: 0");
	expect(css).toContain("main:has(> .browser-pane) #banner { display: none; }");
});

test("loading shows one muted status line without the placeholder block", async () => {
	const h = harness({ rects: [{ ...RECT_A }, { ...RECT_A }] });
	try {
		const opening = h.pane.open();
		all(h.doc.body, "browser-url")[0].value = DEFAULT_URL;
		const status = find(h.doc.body, "browser-status");
		await waitForStatus(status, LOADING_STATUS);
		expect(find(h.doc.body, "browser-empty").hidden).toBe(true);
		expect(textOf(status)).toBe(LOADING_STATUS);
		const loading = textOf(find(h.doc.body, "browser-pane")).match(/Loading github\.com\u2026/g) ?? [];
		expect(loading).toHaveLength(1);
		expect(textOf(find(h.doc.body, "browser-placeholder"))).not.toContain("Loading");
		expect(find(h.doc.body, "browser-surface").className).toContain("is-loading");
		await opening;
	} finally {
		h.restore();
	}
});
