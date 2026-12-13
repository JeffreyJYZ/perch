import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { failureText, hostOf, loadingText } from "./browser-pane.status.js";

const CSS = readFileSync(new URL("./browser-pane.css", import.meta.url), "utf8");

test("the status text names only the host, never credentials, port or path", () => {
	expect(hostOf("https://github.com")).toBe("github.com");
	expect(hostOf("https://user:secret@github.com:443/private?x=1")).toBe("github.com");
	expect(hostOf("developer.mozilla.org/en-US/docs")).toBe("developer.mozilla.org");
});

test("status lines use the host and a quiet ellipsis", () => {
	expect(loadingText("github.com")).toBe("Loading github.com\u2026");
	expect(failureText("github.com")).toBe("Could not load github.com");
});

test("the status strip is 11px mono and muted", () => {
	const at = CSS.indexOf(".browser-status {");
	const rule = CSS.slice(at, CSS.indexOf("}", at));
	expect(rule).toContain("calc(var(--p-type-micro-size) * var(--scale))");
	expect(rule).toContain("var(--mono)");
	expect(rule).toContain("var(--text-muted)");
});

test("placeholder motion is opt-in, never a default animation", () => {
	expect(CSS).toContain("@media (prefers-reduced-motion: no-preference)");
	expect(CSS).toContain(".browser-placeholder.browser-placeholder-anim");
	expect(CSS).not.toContain(".browser-placeholder { animation:");
});
