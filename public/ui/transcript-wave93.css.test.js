import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const ROOT = new URL("./", import.meta.url);
const read = (name) => readFileSync(new URL(name, ROOT), "utf8");

const SHEETS = ["transcript-wave93.css", "transcript-wave93-blocks.css", "transcript-wave93-states.css"];
const MODULES = [
	"transcript-syntax.js", "transcript-skin-rows.js", "transcript-skin.js", "transcript-skin.harness.js",
	"transcript-items.js", "transcript-items-extra.js", "transcript-row-content.test.js",
	"transcript-skin.link.test.js", "transcript-skin.turns.test.js", "transcript-skin.blocks.test.js",
	"transcript-skin.states.test.js",
];

test("wave-93 sheets carry no literal colour and use the token ramp", () => {
	const css = SHEETS.map(read).join("\n");
	expect(css.match(/#[0-9a-f]{3,8}\b/gi)).toBeNull();
	expect(css.match(/\brgba?\(/gi)).toBeNull();
	for (const token of [
		"--p-bg-canvas", "--p-bg-panel", "--p-bg-raised", "--p-fg-1", "--p-fg-2", "--p-fg-3",
		"--p-line", "--p-radius", "--p-hairline", "--p-row-sm", "--p-row-md",
		"--p-accent", "--p-success-soft", "--p-danger-soft",
		"--p-syntax-keyword", "--p-syntax-function", "--p-syntax-type",
		"--p-syntax-string", "--p-syntax-number", "--p-syntax-comment", "--p-syntax-punctuation",
	]) {
		expect(css, token).toContain(`var(${token})`);
	}
});

test("transcript.css imports the wave-93 layer and diff tints stay soft", () => {
	expect(read("transcript.css")).toContain('@import url("./transcript-wave93.css")');
	const blocks = read("transcript-wave93-blocks.css");
	expect(blocks).toContain("background: var(--p-success-soft)");
	expect(blocks).toContain("background: var(--p-danger-soft)");
	expect(blocks).toContain("color: var(--p-syntax-function)");
});

test("every new file stays within the 200-line cap", () => {
	for (const name of [...SHEETS, ...MODULES, "transcript-wave93.css.test.js"]) {
		const lines = read(name).split("\n").length;
		expect(lines, name).toBeLessThanOrEqual(200);
	}
});
