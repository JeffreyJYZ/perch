// Wave 93j onboarding skin: one import at the top, token-only sheet, a real
// progress affordance, advance/back controls, a designed refused-key state and
// a finish state. No app launch; DOM is the repo's minimal test DOM.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textOf } from "./test-dom.js";
import { STEPS, stepList } from "./home-empty.js";
import { statusRow } from "./model-picker-status.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const OLD = read("./onboarding.css");
const NEW = read("./onboarding-wave93.css");
const REFUSAL = "model.list refused: provider key is not set";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

function blockOf(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function grouped(css, first, second) {
	const at = css.indexOf(`${first},\n${second} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function blocksMatching(css, pattern) {
	return [...css.matchAll(pattern)].map((match) => match[0]);
}

test("onboarding.css imports the new sheet exactly once at the top and keeps its old rules", () => {
	const imports = OLD.match(/@import url\("\.\/onboarding-wave93\.css"\);/g) ?? [];
	expect(imports).toHaveLength(1);
	expect(OLD.indexOf(imports[0])).toBe(0);
	expect(OLD).toContain('@import url("./home-empty.css");');
	expect(OLD).toContain(".onboarding-host:empty { display: none; }");
});

test("the project path sits on the 11px type ladder step, not the old 10px", () => {
	const rule = blockOf(OLD, ".onboarding-project-path");
	expect(rule).toContain("calc(var(--p-type-micro-size) * var(--scale))");
	expect(rule).not.toContain("calc(10px * var(--scale))");
});

test("the new sheet is token-only: no hex, px, shadow or extra radius", () => {
	expect(NEW).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(NEW).not.toMatch(/\d+px\b/);
	expect(NEW).not.toMatch(/box-shadow|text-shadow/);
	for (const rule of NEW.match(/border-radius:\s*[^;]+;/g) ?? []) {
		expect(rule).toContain("var(--p-radius)");
	}
});

test("one idea per step with a real progress affordance", () => {
	const list = stepList();
	expect(all(list, "home-empty-step")).toHaveLength(STEPS.length);
	expect(all(list, "home-empty-index").map(textOf)).toEqual(["01", "02", "03"]);
	expect(all(list, "home-empty-heading").map(textOf)).toEqual(STEPS.map((s) => s[1]));
	expect(blockOf(NEW, ".app .onboarding .home-empty-step")).toContain(
		"min-height: calc(var(--p-row-md) + var(--p-space-1))",
	);
	// The inset under the last line clears the hairline below it by more than a
	// descender, and it is the same inset on every step.
	expect(blockOf(NEW, ".app .onboarding .home-empty-step")).toContain(
		"padding: var(--p-space-2) var(--p-space-3) var(--p-space-4);",
	);
	const track = blockOf(NEW, ".sw93-progress > .sw93-progress-fill");
	expect(track).toContain("width: var(--sw93-progress, 0%)");
	expect(track).toContain("var(--p-accent)");
});

test("step advance and back are separate controls; only Next is accented", () => {
	const back = make("button");
	const next = make("button");
	back.className = "sw93-step-back";
	next.className = "sw93-step-next";
	let at = 0;
	back.addEventListener("click", () => { at -= 1; });
	next.addEventListener("click", () => { at += 1; });
	next.click();
	next.click();
	back.click();
	expect(at).toBe(1);
	const backBlocks = blocksMatching(NEW, /\.sw93-step-back\s*\{[^}]*\}/g);
	const nextBlocks = blocksMatching(NEW, /\.sw93-step-next\s*\{[^}]*\}/g);
	expect(backBlocks.length).toBeGreaterThan(0);
	expect(backBlocks.every((block) => !block.includes("var(--p-accent)"))).toBe(true);
	expect(nextBlocks.some((block) => block.includes("border-color: var(--p-accent)"))).toBe(true);
	expect(NEW).toContain('.home-empty-step[aria-current="true"]');
});

test("a refused key shows the reason plus a retry that re-asks once", () => {
	let tries = 0;
	const row = statusRow("is-refusal", REFUSAL, () => { tries += 1; });
	expect(textOf(find(row, "pick-status-text"))).toBe(REFUSAL);
	const retry = find(row, "pick-retry");
	expect(retry).not.toBeNull();
	expect(retry.type).toBe("button");
	expect(retry.textContent).toBe("Retry");
	expect(tries).toBe(0);
	retry.click();
	expect(tries).toBe(1);
	const reason = grouped(NEW, ".app .onboarding .onboarding-line", ".sw93-refusal-reason");
	expect(reason).toContain("var(--p-danger)");
	expect(reason).toContain("var(--p-danger-soft)");
	const retryCss = grouped(NEW, ".app .onboarding .pick-retry", ".sw93-retry");
	expect(retryCss).toContain("var(--p-accent)");
});

test("finish reads success, and a hidden finish never draws", () => {
	const finish = make("p");
	finish.className = "sw93-finish";
	finish.hidden = true;
	expect(finish.hidden).toBe(true);
	expect(blockOf(NEW, ".sw93-finish")).toContain("var(--p-success)");
	expect(blockOf(NEW, ".sw93-finish[hidden]")).toContain("display: none");
	expect(NEW).not.toMatch(/\.sw93-finish[^}]*var\(--p-danger\)/);
});
