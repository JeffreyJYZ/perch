// Pairing block: the link carries the real URL and token; the visible preview never does.
import { expect, test } from "bun:test";
import { textOf } from "./test-dom.js";
import { flush, harness, SECRET, SERVER_URL } from "./connect-pane.harness.js";
import { maskedPreview, pairingLink } from "./pairing-link.js";

test("a running server renders the link with the exact URL and token in the href", async () => {
	const h = harness();
	try {
		await flush();
		const href = h.byClass("pairing-preview").getAttribute("href");
		expect(href).toBe(`perch://connect?url=${SERVER_URL}&token=${SECRET}`);
		expect(href).toBe(pairingLink(SERVER_URL, SECRET));
		const parsed = new URL(href);
		expect(parsed.protocol).toBe("perch:");
		expect(parsed.hostname).toBe("connect");
		expect(parsed.searchParams.get("url")).toBe(SERVER_URL);
		expect(parsed.searchParams.get("token")).toBe(SECRET);
		expect(textOf(h.byClass("pairing-url"))).toBe(SERVER_URL);
		expect(textOf(h.byClass("pairing-heading"))).toBe("Connection");
	} finally {
		h.restore();
	}
});

test("the visible text keeps the token masked", async () => {
	const h = harness();
	try {
		await flush();
		expect(textOf(h.byClass("pairing-preview"))).toBe(
			maskedPreview(SERVER_URL),
		);
		expect(
			textOf(h.host),
			"the visible text keeps the token masked",
		).not.toContain(SECRET);
		expect(textOf(h.host)).toContain("••••");
	} finally {
		h.restore();
	}
});

test("Copy writes the link once", async () => {
	const h = harness();
	try {
		await flush();
		const href = h.byClass("pairing-preview").getAttribute("href");
		h.byClass("pairing-copy").fire("click");
		await flush();
		expect(h.written).toEqual([href]);
		expect(h.byClass("pairing-copy").getAttribute("data-copied")).toBe("");
	} finally {
		h.restore();
	}
});

test("Open calls opener with the same link", async () => {
	const h = harness();
	try {
		await flush();
		const href = h.byClass("pairing-preview").getAttribute("href");
		h.byClass("pairing-open").fire("click");
		await flush();
		expect(h.plugins).toEqual([
			{ ns: "opener", cmd: "openUrl", args: { url: href } },
		]);
	} finally {
		h.restore();
	}
});

test("a stopped server draws no block and never reads the token", async () => {
	const h = harness({ status: { ok: true, enabled: false } });
	try {
		await flush();
		expect(h.byClass("pairing-link")).toBeNull();
		expect(h.calls).toEqual(["server.status"]);
	} finally {
		h.restore();
	}
});
