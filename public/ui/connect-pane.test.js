import { expect, test } from "bun:test";
import { textOf } from "./test-dom.js";
import { flush, harness, SECRET } from "./connect-pane.harness.js";

const INTERACTIVE = new Set(["input", "select", "textarea", "button"]);

function walk(node, out = []) {
	out.push(node);
	for (const kid of node.children ?? []) walk(kid, out);
	return out;
}

function isInteractive(node) {
	if (INTERACTIVE.has(node.tagName)) return true;
	return node.tagName === "a" && node.getAttribute?.("href") != null;
}

function nameOf(root, node) {
	const aria = node.getAttribute?.("aria-label");
	if (aria) return aria;
	const ref = node.getAttribute?.("aria-labelledby");
	if (ref) {
		return ref
			.split(/\s+/)
			.map((id) => walk(root).find((row) => row.id === id)?.textContent ?? "")
			.join(" ")
			.trim();
	}
	if (node.id) {
		const label = walk(root).find(
			(row) => row.tagName === "label" && row.getAttribute("for") === node.id,
		);
		if (label) return (label.textContent ?? "").trim();
	}
	if (node.tagName === "button" || node.tagName === "a")
		return (node.textContent ?? "").trim();
	return "";
}

test("the pane draws the URL and never the token as visible text until Reveal", async () => {
	const h = harness();
	try {
		await flush();
		expect(textOf(h.byClass("connect-status"))).toBe(
			"Server: running at http://127.0.0.1:4317",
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

test("status off prefixes the state and explains the hidden token block", async () => {
	const off = harness({ status: { ok: true, enabled: false } });
	try {
		await flush();
		expect(textOf(off.byClass("connect-status"))).toBe("Server: off");
		expect(textOf(off.byClass("connect-token-path"))).toBe("—");
		// A control that cannot be used is not drawn disabled; the line says why.
		expect(off.byClass("connect-token-path").parent.hidden).toBe(true);
		expect(off.byClass("connect-controls").hidden).toBe(true);
		expect(textOf(off.byClass("connect-line"))).toBe(
			"Turn the server on to see its token.",
		);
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

test("the loopback state line describes the checkbox it belongs to", async () => {
	const h = harness();
	try {
		await flush();
		const described = (h.toggle.getAttribute("aria-describedby") ?? "").split(/\s+/);
		expect(described).toContain(h.state.id);
		expect(h.state.parent).toBe(h.host);
		expect(textOf(h.state)).toBe("Server: running at http://127.0.0.1:4317");
		const label = walk(h.host).find(
			(row) => row.tagName === "label" && row.getAttribute("for") === h.toggle.getAttribute("id"),
		);
		expect(textOf(label)).toBe("Accept local requests");
	} finally {
		h.restore();
	}
});

test("every interactive element in the loopback section has an accessible name", async () => {
	const h = harness();
	try {
		await flush();
		const interactive = walk(h.host).filter(isInteractive);
		expect(interactive.length).toBeGreaterThan(2);
		for (const node of interactive) {
			expect(
				nameOf(h.host, node),
				`${node.tagName} "${node.className}" has no accessible name`,
			).not.toBe("");
		}
	} finally {
		h.restore();
	}
});

test("no interactive element is nested inside another", async () => {
	const h = harness();
	try {
		await flush();
		for (const node of walk(h.host).filter(isInteractive)) {
			for (let parent = node.parent; parent; parent = parent.parent) {
				expect(
					isInteractive(parent),
					`${node.tagName} is nested inside ${parent.tagName}`,
				).toBe(false);
			}
		}
	} finally {
		h.restore();
	}
});
