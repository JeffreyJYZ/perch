import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { ALLOWED_ORIGINS, DEFAULT_URL, SURFACE_LABEL } from "./browser-pane.js";
import { harness, RECT_A, REFUSAL } from "./browser-pane.harness.js";

const settle = () => Bun.sleep(20);
const SENTENCE =
	"example.com is not an allowed site. Allowed sites: https://github.com, https://developer.mozilla.org.";

test("the host and its stylesheet link mount at runtime, above the composer", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const link = h.doc.head.children.find(
			(node) => node.getAttribute?.("href") === "/ui/browser-pane.css",
		);
		expect(link?.getAttribute("rel")).toBe("stylesheet");
		const composer = h.doc.getElementById("composer");
		const kids = composer.parentNode.children;
		expect(kids[kids.indexOf(h.host()) + 1]).toBe(composer);
		expect(h.host().getAttribute("role")).toBe("region");
		expect(h.host().getAttribute("aria-label")).toBe("Browser");
	} finally {
		h.restore();
	}
});

test("open sends the reserved host rect as bounds, then reads state once", async () => {
	const h = harness();
	try {
		await h.pane.open();
		expect(h.calls[0]).toEqual({
			namespace: "browser",
			command: "open",
			args: { label: SURFACE_LABEL, url: DEFAULT_URL, bounds: RECT_A },
		});
		expect(h.calls.map((call) => call.command)).toEqual(["open", "state"]);
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view"); // unattached loads report in the status strip
	} finally {
		h.restore();
	}
});

test("a loading state draws the host and a quiet placeholder, never a badge", async () => {
	const h = harness({ answers: { state: { ok: true, loading: true, title: "GitHub" } } });
	try {
		await h.pane.open();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loading github.com\u2026");
		expect(find(h.host(), "browser-status").className).toBe("browser-status");
		expect(find(h.host(), "browser-surface").className).toContain("is-loading");
		expect(find(h.host(), "browser-placeholder").classList.contains("browser-placeholder-anim")).toBe(true);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("Go calls navigate with the URL typed in the field", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const field = find(h.host(), "browser-url");
		field.value = "https://developer.mozilla.org/en-US/";
		find(h.host(), "browser-go").click();
		await settle();
		expect(h.calls.find((call) => call.command === "navigate")).toEqual({
			namespace: "browser",
			command: "navigate",
			args: { label: SURFACE_LABEL, url: "https://developer.mozilla.org/en-US/" },
		});
	} finally {
		h.restore();
	}
});

test("Close calls browser.close once, removes the host, and a second Close is a no-op", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const button = find(h.host(), "browser-close");
		button.click();
		await settle();
		button.click(); // the same detached control: a second Close must do nothing
		await settle();
		expect(h.calls.filter((call) => call.command === "close")).toHaveLength(1);
		expect(h.host()).toBe(null);
		expect(h.pane.isOpen()).toBe(false);
	} finally {
		h.restore();
	}
});

test("a refused origin reads as a sentence naming the site and allowed set", async () => {
	const h = harness({ refusal: { command: "open", message: REFUSAL } });
	try {
		await h.pane.open();
		// .browser-error carries the human sentence, not crust's command and setting key.
		expect(textOf(find(h.host(), "browser-error"))).toBe(SENTENCE);
		expect(h.calls.map((call) => call.command)).toEqual(["open"]);
		expect(h.pane.isOpen()).toBe(false);
	} finally {
		h.restore();
	}
});

test("a thrown refusal is drawn verbatim too", async () => {
	const h = harness({
		refusal: { command: "open", message: "browser.open refused by the gateway", throw: true },
	});
	try {
		await h.pane.open();
		expect(textOf(find(h.host(), "browser-error"))).toBe("browser.open refused by the gateway");
	} finally {
		h.restore();
	}
});

test("the pane prints both allowlisted origins as text", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const drawn = textOf(find(h.host(), "browser-origins"));
		for (const origin of ALLOWED_ORIGINS) expect(drawn).toContain(origin);
	} finally {
		h.restore();
	}
});
