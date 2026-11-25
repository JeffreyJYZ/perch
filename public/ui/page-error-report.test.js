// Boot errors must land in the host log with the real stack: offscreen probes read
// that log, and a swallowed note alone left every capture waiting on ui.state.
import { expect, test } from "bun:test";
import { reportError } from "./page-error-report.js";

test("reportError writes page.error plus the stack through the page bridge", () => {
	const saved = globalThis.window;
	const calls = [];
	globalThis.window = { crust: { invoke: (...args) => { calls.push(args); return {}; } } };
	try {
		reportError(new Error("boom"));
		expect(calls.length).toBe(1);
		expect(calls[0][0]).toBe("logging");
		expect(calls[0][1]).toBe("write");
		expect(calls[0][2].level).toBe("error");
		expect(calls[0][2].message).toContain("page.error boot Error: boom");
	} finally {
		globalThis.window = saved;
	}
});

test("reportError stays inert without a bridge", () => {
	const saved = globalThis.window;
	globalThis.window = undefined;
	try {
		expect(() => reportError(new Error("boom"))).not.toThrow();
	} finally {
		globalThis.window = saved;
	}
});
