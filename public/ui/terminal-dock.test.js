// Wave 93i dock treatment: one frame, a real prompt/caret, classified output,
// a designed empty state and a token-only palette that follows both themes.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./terminal.js";
import { classifyLine, paintOutput, stripBootNoise, LINE_CLASS } from "./terminal-lines.js";

const FRAME = readFileSync(new URL("./terminal-frame.css", import.meta.url), "utf8");
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const rules = (selector) => {
	const at = FRAME.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return FRAME.slice(at, FRAME.indexOf("}", at));
};

function harness() {
	const saved = globalThis.document;
	const head = make("head");
	const body = make("body");
	globalThis.document = { head, body, createElement: make, getElementById: () => null };
	const events = new Map();
	const crust = {
		invoke: async () => ({ ok: true, id: "pty-1" }),
		listen: (name, fn) => {
			const list = events.get(name) ?? [];
			list.push(fn);
			events.set(name, list);
			return () => list.splice(list.indexOf(fn), 1);
		},
	};
	const api = mount({ crust });
	return {
		api, body,
		fire: (name, data) => { for (const fn of events.get(name) ?? []) fn(data); },
		restore: () => { globalThis.document = saved; },
	};
}

test("prompt glyph and native caret sit on the pinned input row", async () => {
	const h = harness();
	try {
		await h.api.open();
		expect(find(h.body, "terminal-prompt").textContent).toBe("›");
		expect(h.api.input.getAttribute("placeholder")).toBe("run a command…");
		expect(h.api.prompt.parent).toBe(h.api.input.parent);
		expect(FRAME).toContain("caret-color: var(--p-accent)");
		expect(FRAME).toContain("#terminal-dock .terminal-input-line {");
		expect(FRAME).toContain("border-top: var(--p-hairline) solid var(--p-line)");
	} finally {
		h.restore();
	}
});

test("stderr lines get the danger class, stdout and command stay in the fg ramp", () => {
	expect(classifyLine("zsh:1: no such file or directory: foo")).toBe("stderr");
	expect(classifyLine("ok, 2 files", "")).toBe("stdout");
	expect(classifyLine("jyz@mac ~ % ls", "ls")).toBe("command");
	const h = harness();
	try {
		paintOutput(h.api.log, "hello\nerror: broken\n› pwd", globalThis.document, "pwd");
		expect(all(h.api.log, LINE_CLASS.stderr)).toHaveLength(1);
		expect(all(h.api.log, LINE_CLASS.stdout)).toHaveLength(1);
		expect(all(h.api.log, LINE_CLASS.command)).toHaveLength(1);
		expect(rules("#terminal-dock .terminal-line--stderr")).toContain("color: var(--p-danger)");
		expect(FRAME).toContain("#terminal-dock .terminal-line--command { color: var(--p-fg-1); }");
		expect(FRAME).toContain("#terminal-dock .terminal-line--stdout { color: var(--p-fg-2); }");
	} finally {
		h.restore();
	}
});

test("one hairline frame wraps the head, output and input; nothing is nested", () => {
	expect(FRAME).toMatch(/#terminal-dock \{[^}]*border: var\(--p-hairline\) solid var\(--p-line\)/);
	expect(FRAME).toContain("#terminal-dock .terminal-log {");
	expect(FRAME).toMatch(/#terminal-dock \.terminal-log \{[^}]*border: 0;/);
	expect(FRAME).toContain("#terminal-dock .terminal-frame {");
	expect(FRAME).not.toContain("box-shadow: 0");
	expect(FRAME).toContain("box-shadow: none");
	const h = harness();
	try {
		expect(all(h.body, "terminal-frame")).toHaveLength(1);
		expect(h.api.frame.className).toBe("terminal-frame");
		expect(h.api.frame.children).toContain(h.api.log);
		expect(h.api.frame.children).toContain(h.api.empty);
		expect(h.api.frame.children).toContain(h.api.prompt.parent);
	} finally {
		h.restore();
	}
});

test("the empty state gives one line and the focus chord, then hides on output", async () => {
	const h = harness();
	try {
		await h.api.open();
		expect(h.api.empty.hidden).toBe(false);
		expect(textOf(h.api.empty)).toContain("Command output appears here after each run.");
		expect(textOf(h.api.empty)).toContain("mod+shift+` focuses the terminal");
		h.fire("pty-data", { id: "pty-1", chunk: btoa("ready\n") });
		expect(h.api.empty.hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("close is a 28x28 icon button with only a focus ring", () => {
	const h = harness();
	try {
		const close = find(h.body, "terminal-close");
		expect(close.textContent).toBe("×");
		expect(close.classList.contains("icon-button")).toBe(true);
		expect(close.getAttribute("aria-label")).toBe("Close terminal");
		expect(FRAME).toContain("#terminal-dock .terminal-close:focus-visible {");
		expect(rules("#terminal-dock .terminal-close.icon-button")).toContain("inline-size: var(--p-row-sm)");
		expect(rules("#terminal-dock .terminal-close.icon-button")).toContain("block-size: var(--p-row-sm)");
	} finally {
		h.restore();
	}
});

test("the dock has no empty error band under the input row", () => {
	const h = harness();
	try {
		expect(h.api.host.children.map((node) => node.className)).toEqual([
			"terminal-bar",
			"terminal-frame",
			"terminal-error",
		]);
		expect(h.api.line.textContent).toBe("");
		expect(rules("#terminal-dock .terminal-error:empty")).toContain("display: none");
		expect(FRAME).not.toContain("padding-bottom:");
	} finally {
		h.restore();
	}
});

const RC_ERROR = "/Users/jyz/.local/state/opencode/shell-rc/.zshrc:source:21: no such file or directory: /Users/jyz/Library/Caches/oh-my-zsh.sh";

test("boot rc noise is dropped once; a real error is kept", async () => {
	const first = stripBootNoise(`${RC_ERROR}\njyz@mac ~ %`);
	expect(first.text).toBe("jyz@mac ~ %");
	expect(first.noiseLine).toBe(RC_ERROR);
	const later = stripBootNoise(`${RC_ERROR}\njyz@mac ~ %\nerror: real failure`, first.noiseLine);
	expect(later.text).toBe("jyz@mac ~ %\nerror: real failure");
	expect(stripBootNoise("zsh: command not found: foo\nmore").text).toBe("zsh: command not found: foo\nmore");

	const h = harness();
	try {
		await h.api.open();
		h.fire("pty-data", { id: "pty-1", chunk: btoa(`${RC_ERROR}\njyz@mac ~ %`) });
		expect(textOf(h.api.log)).not.toContain("shell-rc");
		expect(textOf(h.api.log)).toContain("jyz@mac ~ %");
	} finally {
		h.restore();
	}
});

test("a 400-character stderr line keeps its class and the sheet wraps it", () => {
	const h = harness();
	try {
		const long = `zsh:1: no such file: ${"/Library/Caches/perch/".repeat(20)}`;
		expect(long.length).toBeGreaterThan(400);
		paintOutput(h.api.log, long, globalThis.document, "");
		const line = h.api.log.children[0];
		expect(line.className).toContain(LINE_CLASS.stderr);
		expect(line.textContent).toBe(long);
		expect(all(h.api.log, LINE_CLASS.stderr)).toHaveLength(1);
		expect(rules("#terminal-dock .terminal-log")).toContain("white-space: pre-wrap");
		const wrap = rules("#terminal-dock .terminal-line");
		expect(wrap).toContain("white-space: pre-wrap");
		expect(wrap).toContain("overflow-wrap: anywhere");
		expect(wrap).toContain("text-indent: calc(-1 * var(--p-space-4))");
		expect(rules("#terminal-dock .terminal-line--stderr")).toContain("var(--p-font-mono)");
	} finally {
		h.restore();
	}
});

test("geometry rows: dock gap, 11px title and 28px close are token rules", () => {
	expect(FRAME).toMatch(/#terminal-dock \{[^}]*gap: 0;/);
	expect(rules("#terminal-dock .terminal-title")).toContain("var(--p-type-micro-size)");
	expect(rules("#terminal-dock .terminal-close")).toContain("min-block-size: var(--p-row-sm)");
	expect(rules("#terminal-dock .terminal-close")).toContain("min-inline-size: var(--p-row-md)");
	expect(FRAME).not.toMatch(/font-size:\s*10px/);
});

test("the frame is token-only and both themes are token swaps", () => {
	for (const sheet of [FRAME]) {
		expect(sheet).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(sheet).not.toMatch(/\d+px\b/);
	}
	expect(TOKENS).toContain('[data-theme="light"]');
	expect(TOKENS).toContain("--p-fg-1: var(--p-color-text)");
	expect(TOKENS).toContain("--p-line: var(--p-color-hairline)");
});
