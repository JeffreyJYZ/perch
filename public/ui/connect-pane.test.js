import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount } from "./connect-pane.js";

const SECRET = "6b3f9c-secret-server-token";
const RUNNING = {
	ok: true,
	enabled: true,
	url: "http://127.0.0.1:4317",
	tokenPath: "/tmp/perch/server.json",
};

function harness({ status = RUNNING, token = { ok: true, token: SECRET }, statusError } = {}) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const savedNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const calls = [];
	const written = [];
	globalThis.document = { createElement: make, activeElement: null };
	globalThis.window = {
		crust: {
			ready: Promise.resolve(),
			async invoke(name) {
				calls.push(name);
				if (name === "server.status") {
					if (statusError) throw new Error(statusError);
					return status;
				}
				if (name === "server.token") {
					if (token instanceof Error) throw token;
					return token;
				}
				return undefined;
			},
		},
	};
	globalThis.navigator = {
		clipboard: {
			async writeText(text) {
				written.push(text);
			},
		},
	};
	const host = make("div");
	const toggle = make("input");
	const pane = mount({}, host, toggle);
	return {
		host,
		pane,
		calls,
		written,
		toggle,
		byClass: (cls) => find(host, cls),
		restore() {
			if (savedNav) Object.defineProperty(globalThis, "navigator", savedNav);
			else delete globalThis.navigator;
			globalThis.window = savedWindow;
			globalThis.document = savedDocument;
		},
	};
}

const flush = () => Bun.sleep(0);

test("the pane draws the URL and never the token until Reveal is pressed", async () => {
	const h = harness();
	try {
		await flush();
		expect(textOf(h.byClass("connect-status"))).toBe("Running at http://127.0.0.1:4317");
		expect(textOf(h.byClass("connect-token-path"))).toBe("/tmp/perch/server.json");
		expect(textOf(h.host)).not.toContain(SECRET);
		expect(h.calls).toEqual(["server.status"]);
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
		expect(textOf(h.byClass("connect-token")), "hiding clears the token from the DOM").toBe("");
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
			"server.token refused: the server is not running",
		);
		expect(textOf(h.byClass("connect-token"))).toBe("");
		expect(h.calls).toEqual(["server.status", "server.token"]);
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
			"server.status refused: status file is unreadable",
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
		expect(textOf(h.byClass("connect-line"))).toBe("Applies on the next launch.");
	} finally {
		h.restore();
	}
});
