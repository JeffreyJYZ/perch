import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { DEFAULT_URL } from "./browser-pane.js";
import { harness } from "./browser-pane.harness.js";

const settle = () => Bun.sleep(25);
const loading = () => ({ ok: true, loading: true, title: "GitHub", url: DEFAULT_URL });
const ready = () => ({ ok: true, loading: false, title: "GitHub", url: DEFAULT_URL });

test("a load that never reports ready fails at the deadline", async () => {
	const h = harness({ answers: { state: loading }, pollMs: 2, loadDeadlineMs: 30 });
	try {
		await h.pane.open();
		await Bun.sleep(80);
		expect(textOf(find(h.host(), "browser-error"))).toBeTruthy();
		expect(find(h.host(), "browser-retry").hidden).toBe(false);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("a load that reports ready before the deadline paints ready and never fails", async () => {
	let first = true;
	const h = harness({
		answers: { state: () => (first ? (first = false, loading()) : ready()) },
		pollMs: 2,
		loadDeadlineMs: 100,
	});
	try {
		await h.pane.open();
		await settle();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view");
		expect(find(h.host(), "browser-retry").hidden).toBe(true);
		await Bun.sleep(150);
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view");
		expect(find(h.host(), "browser-retry").hidden).toBe(true);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("a second load started before the first deadline is not failed by the first timer", async () => {
	let readyAllowed = false;
	const h = harness({
		answers: { state: () => (readyAllowed ? ready() : loading()) },
		pollMs: 2,
		loadDeadlineMs: 60,
	});
	try {
		await h.pane.open();
		await Bun.sleep(10);
		readyAllowed = true;
		find(h.host(), "browser-url").value = DEFAULT_URL;
		await h.pane.navigate();
		await Bun.sleep(120);
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view");
		expect(find(h.host(), "browser-retry").hidden).toBe(true);
	} finally {
		await h.pane.close();
		h.restore();
	}
});