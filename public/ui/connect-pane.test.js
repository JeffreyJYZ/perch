import { expect, test } from "bun:test";
import { textOf } from "./test-dom.js";
import { flush, harness, SECRET } from "./connect-pane.harness.js";

test("the pane draws the URL and never the token as visible text until Reveal", async () => {
	const h = harness();
	try {
		await flush();
		expect(textOf(h.byClass("connect-status"))).toBe(
			"Running at http://127.0.0.1:4317",
		);
		expect(textOf(h.byClass("connect-token-path"))).toBe(
			"/tmp/perch/server.json",
		);
		expect(textOf(h.host)).not.toContain(SECRET);
		// The pairing link fetches the token once; Reveal reuses that cached value.
		expect(h.calls).toEqual(["server.status", "server.token"]);
		h.byClass("connect-reveal").fire("click");
		await flush();
		expect(textOf(h.byClass("connect-token"))).toBe(SECRET);
		expect(h.calls).toEqual(["server.status", "server.token"]);
	} finally {
		h.restore();
	}
});

test("hiding clears the token from the DOM", async () => {
	const h = harness();
	try {
		await flush();
		h.byClass("connect-reveal").fire("click");
		await flush();
		expect(textOf(h.byClass("connect-token"))).toBe(SECRET);
		h.byClass("connect-hide").fire("click");
		expect(
			textOf(h.byClass("connect-token")),
			"hiding clears the token from the DOM",
		).toBe("");
		expect(textOf(h.host)).not.toContain(SECRET);
	} finally {
		h.restore();
	}
});

test("a refused reveal keeps the pane wordless about the token", async () => {
	const h = harness({ token: new Error("the server is not running") });
	try {
		await flush();
		h.byClass("connect-reveal").fire("click");
		await flush();
		expect(textOf(h.byClass("connect-line"))).toBe(
			"Could not read the server token. the server is not running",
		);
		expect(textOf(h.byClass("connect-token"))).toBe("");
		expect(h.calls).toEqual(["server.status", "server.token", "server.token"]);
	} finally {
		h.restore();
	}
});

test("status off draws Off with no path and a refusal names the command", async () => {
	const off = harness({ status: { ok: true, enabled: false } });
	try {
		await flush();
		expect(textOf(off.byClass("connect-status"))).toBe("Off");
		expect(textOf(off.byClass("connect-token-path"))).toBe("—");
	} finally {
		off.restore();
	}
	const failed = harness({ statusError: "status file is unreadable" });
	try {
		await flush();
		expect(textOf(failed.byClass("connect-line"))).toBe(
			"Could not read the server status. status file is unreadable",
		);
	} finally {
		failed.restore();
	}
});

test("Copy path and Copy token write the visible values", async () => {
	const h = harness();
	try {
		await flush();
		h.byClass("about-copy-button").fire("click");
		h.byClass("connect-reveal").fire("click");
		await flush();
		h.byClass("connect-copy-token").fire("click");
		await flush();
		expect(h.written).toEqual(["/tmp/perch/server.json", SECRET]);
	} finally {
		h.restore();
	}
});

test("changing the on/off toggle says the change applies on the next launch", async () => {
	const h = harness();
	try {
		await flush();
		h.toggle.fire("change");
		expect(textOf(h.byClass("connect-line"))).toBe(
			"Applies on the next launch.",
		);
	} finally {
		h.restore();
	}
});
