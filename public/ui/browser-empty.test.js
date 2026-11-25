// A fresh browser viewport is a designed empty state, never a grey box.
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { harness, RECT_A } from "./browser-pane.harness.js";
import { DEFAULT_URL } from "./browser-pane.js";
import { buildHost } from "./browser-pane.dom.js";
import { paint } from "./browser-pane.status.js";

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

test("loading shows one muted status line without the placeholder block", async () => {
	const h = harness({ rects: [{ ...RECT_A }, { ...RECT_A }] });
	try {
		const loading = h.pane.open();
		all(h.doc.body, "browser-url")[0].value = DEFAULT_URL;
		await Bun.sleep(0);
		expect(find(h.doc.body, "browser-empty").hidden).toBe(true);
		const status = find(h.doc.body, "browser-status");
		expect(textOf(status)).toContain("Loading");
		expect(find(h.doc.body, "browser-surface").className).toContain("is-loading");
		await loading;
	} finally {
		h.restore();
	}
});
