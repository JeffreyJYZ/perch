import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { DEFAULT_URL, SURFACE_LABEL } from "./browser-pane.js";
import { harness, RECT_A, REFUSAL } from "./browser-pane.harness.js";

const settle = () => Bun.sleep(25);
const SENTENCE =
	"example.com is not an allowed site. Allowed sites: https://github.com, https://developer.mozilla.org.";
const loading = () => ({ ok: true, loading: true, title: "GitHub", url: DEFAULT_URL });
const ready = () => ({ ok: true, loading: false, title: "GitHub", url: DEFAULT_URL });

test("a prefilled open starts the load and shows Loading with the host only", async () => {
	const h = harness({ answers: { state: loading } });
	try {
		await h.pane.open();
		expect(h.calls[0]).toEqual({
			namespace: "browser",
			command: "open",
			args: { label: SURFACE_LABEL, url: DEFAULT_URL, bounds: RECT_A },
		});
		const status = textOf(find(h.host(), "browser-status"));
		expect(status).toBe("Loading github.com\u2026");
		expect(status).not.toContain("https://");
		expect(status).not.toContain("@");
		expect(status).not.toContain("/");
		expect(find(h.host(), "browser-surface").className).toContain("is-loading");
		expect(find(h.host(), "browser-url").disabled).not.toBe(true);
		expect(find(h.host(), "browser-go").disabled).not.toBe(true);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("a finished load hides the strip and the placeholder", async () => {
	let first = true;
	const h = harness({ answers: { state: () => (first ? (first = false, loading()) : ready()) } });
	try {
		await h.pane.open();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loading github.com\u2026");
		await settle();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view");
		expect(find(h.host(), "browser-surface").className).not.toContain("is-loading");
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("a failed load shows the reason and Retry re-issues the same URL", async () => {
	const h = harness({ refusal: { command: "navigate", message: REFUSAL } });
	try {
		await h.pane.open();
		const url = "https://developer.mozilla.org/en-US/";
		const field = find(h.host(), "browser-url");
		field.value = url;
		find(h.host(), "browser-go").click();
		await settle();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Could not load developer.mozilla.org");
		// .browser-error carries the human sentence, not the raw refusal.
		expect(textOf(find(h.host(), "browser-error"))).toBe(SENTENCE);
		// Rendered-element assertions: tag, accessible name (from contents; no
		// aria-label), and the single click listener come from the harness DOM.
		// text-decoration-line is asserted from the sheet rule in the css test.
		const retry = find(h.host(), "browser-retry");
		expect(retry.tagName).toBe("button");
		expect(retry.type).toBe("button");
		expect(retry.textContent).toBe("Retry");
		expect(retry.getAttribute("aria-label")).toBeUndefined();
		expect(retry.listeners.click).toHaveLength(1);
		expect(retry.hidden).toBe(false);
		retry.click();
		await settle();
		const sent = h.calls.filter((call) => call.command === "navigate");
		expect(sent).toHaveLength(2);
		expect(sent[1].args.url).toBe(url);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("a refused prefilled open shows the reason and Retry re-opens the same URL", async () => {
	const h = harness({ refusal: { command: "open", message: REFUSAL } });
	try {
		await h.pane.open();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Could not load github.com");
		// .browser-error carries the human sentence, not the raw refusal.
		expect(textOf(find(h.host(), "browser-error"))).toBe(SENTENCE);
		expect(find(h.host(), "browser-retry").hidden).toBe(false);
		find(h.host(), "browser-retry").click();
		await settle();
		const opens = h.calls.filter((call) => call.command === "open");
		expect(opens).toHaveLength(2);
		expect(opens[1].args.url).toBe(DEFAULT_URL);
	} finally {
		h.restore();
	}
});

test("an empty URL shows the hint and no grey rectangle", async () => {
	const h = harness({ url: "" });
	try {
		await h.pane.open();
		expect(textOf(find(h.host(), "browser-status"))).toBe("Enter a URL");
		expect(h.calls).toEqual([]);
		expect(find(h.host(), "browser-surface").hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("reduced motion omits the placeholder animation class", async () => {
	const h = harness({ reduceMotion: true, answers: { state: loading } });
	try {
		await h.pane.open();
		const placeholder = find(h.host(), "browser-placeholder");
		expect(placeholder.classList.contains("browser-placeholder-anim")).toBe(false);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

test("Go stays usable during a load and navigates to the typed URL", async () => {
	const h = harness({ answers: { state: loading } });
	try {
		await h.pane.open();
		find(h.host(), "browser-url").value = "https://developer.mozilla.org/";
		find(h.host(), "browser-go").click();
		await settle();
		expect(h.calls.find((call) => call.command === "navigate").args.url).toBe(
			"https://developer.mozilla.org/",
		);
	} finally {
		await h.pane.close();
		h.restore();
	}
});

// The two states the frame contradicted. Carriers are named in each assertion.
test("a failed load shows the error sentence and Retry, never Loaded", async () => {
	const h = harness({ refusal: { command: "open", message: REFUSAL } });
	try {
		await h.pane.open();
		// .browser-error carries "example.com is not an allowed site. Allowed sites: ...".
		expect(textOf(find(h.host(), "browser-error"))).toBe(SENTENCE);
		// .browser-retry carries "Retry", visible.
		const retry = find(h.host(), "browser-retry");
		expect(retry.textContent).toBe("Retry");
		expect(retry.hidden).toBe(false);
		// .browser-origins carries the Allowed origins line beneath.
		expect(textOf(find(h.host(), "browser-origins"))).toBe(
			"Allowed origins: https://github.com, https://developer.mozilla.org",
		);
		// .browser-status carries "Could not load github.com"; .browser-placeholder-copy
		// carries "Page did not load" instead of the old loaded claim.
		expect(textOf(find(h.host(), "browser-status"))).toBe("Could not load github.com");
		expect(textOf(find(h.host(), "browser-placeholder-copy"))).toBe("Page did not load");
		expect(textOf(find(h.host(), "browser-pane"))).not.toContain("Loaded");
	} finally {
		h.restore();
	}
});

test("a ready load still shows its loaded placeholder", async () => {
	const h = harness();
	try {
		await h.pane.open();
		// .browser-status carries "Loaded in the native view" for an unattached page.
		expect(textOf(find(h.host(), "browser-status"))).toBe("Loaded in the native view");
		// .browser-placeholder-copy carries the same loaded placeholder copy.
		expect(textOf(find(h.host(), "browser-placeholder-copy"))).toBe("Loaded in the native view");
	} finally {
		h.restore();
	}
});
