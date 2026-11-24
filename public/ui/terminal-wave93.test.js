// Wave 93i terminal skin: the added sheet is imported once, stays token-only,
// and the rendered exit state turns danger only on failure.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { panesHarness } from "./panes2.harness.js";
import { renderTerminal, STYLE_HREF, STYLE_ID, stylesheet } from "./terminal-skin.js";

const OLD = readFileSync(new URL("./terminal.css", import.meta.url), "utf8");
const SKIN = readFileSync(new URL("./terminal-wave93.css", import.meta.url), "utf8");

test("terminal.css imports the new skin exactly once and keeps its old rules", () => {
	const imports = OLD.match(/@import url\("\.\/terminal-wave93\.css"\);/g) ?? [];
	expect(imports).toHaveLength(1);
	expect(OLD.indexOf(imports[0])).toBe(0);
	expect(OLD).toContain("max-height: 38vh");
	expect(OLD).toContain("position: fixed");
});

test("the new sheet has no literal hex or px size values", () => {
	expect(SKIN).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(SKIN).not.toMatch(/\d+px\b/);
	expect(SKIN).not.toMatch(/box-shadow|text-shadow/);
});

test("two terminal mounts keep one id'd stylesheet link", () => {
	const h = panesHarness();
	try {
		renderTerminal(h.root, { command: "ls" });
		renderTerminal(h.root, { command: "pwd" });
		expect(h.links().length).toBe(1);
		expect(h.links()[0].id).toBe(STYLE_ID);
		expect(h.links()[0].getAttribute("href")).toBe(STYLE_HREF);
		expect(stylesheet).toEqual({ id: STYLE_ID, href: STYLE_HREF });
	} finally {
		h.restore();
	}
});

test("a command row draws prompt, text and caret with a clean exit state", () => {
	const h = panesHarness();
	try {
		renderTerminal(h.root, { command: "git status", exit: 0, output: "clean" });
		const command = find(h.root, "tm-command");
		expect(command).not.toBeNull();
		expect(textOf(command)).toContain("git status");
		expect(find(command, "tm-prompt")).not.toBeNull();
		expect(find(command, "tm-caret")).not.toBeNull();
		const exit = find(h.root, "tm-exit");
		expect(exit.dataset.exit).toBe("0");
		expect(exit.classList.contains("tm-exit--failed")).toBe(false);
		expect(textOf(exit)).toContain("exit 0");
		expect(all(h.root, "tm-output-line")).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a failed exit uses the danger class and a tokenized danger rule", () => {
	const h = panesHarness();
	try {
		renderTerminal(h.root, { command: "false", exit: 1, output: "error: broken" });
		const exit = find(h.root, "tm-exit");
		expect(exit.dataset.exit).toBe("1");
		expect(exit.classList.contains("tm-exit--failed")).toBe(true);
		expect(find(h.root, "tm-output-error")).not.toBeNull();
		expect(SKIN).toContain(".tm-exit--failed { color: var(--p-danger); }");
		expect(SKIN).toContain(".tm-output-error { color: var(--p-danger); }");
	} finally {
		h.restore();
	}
});

test("session rows are dense and tabular in the skin", () => {
	const h = panesHarness();
	try {
		renderTerminal(h.root, { sessions: [{ name: "zsh", meta: "idle" }] });
		expect(all(h.root, "tm-session")).toHaveLength(1);
		expect(textOf(h.root)).toContain("zsh");
		expect(textOf(h.root)).toContain("idle");
		expect(SKIN).toContain("font-variant-numeric: tabular-nums");
	} finally {
		h.restore();
	}
});
