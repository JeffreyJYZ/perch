import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COPY_RULES, findCopyIssues } from "./copy-lint.js";

const root = new URL("../../", import.meta.url).pathname;
const rulesOf = (source, surface) => [...new Set(findCopyIssues(source, surface).map((issue) => issue.rule))];

test("the seven copy rules are distinct and named", () => {
	expect(COPY_RULES).toEqual([
		"action-period",
		"action-title-case",
		"dot-ellipsis",
		"concept-double-name",
		"weak-empty",
		"label-case-mismatch",
		"leading-verb-repeat",
	]);
});

test("a heading and its instruction must not share a leading verb", () => {
	const source = 'const step = ["01", "Choose a project", "Choose a directory"];';
	expect(rulesOf(source, "synthetic")).toContain("leading-verb-repeat");
});

test("an action label ending in a period fails", () => {
	expect(rulesOf('const next = text("button", "pick-action", "Save.");', "synthetic")).toContain("action-period");
});

test("Title Case in an action label fails", () => {
	expect(rulesOf('const next = text("button", "pick-action", "Open Settings");', "synthetic")).toContain(
		"action-title-case",
	);
});

test("three dots used as an ellipsis fail", () => {
	expect(rulesOf('const hint = "Choose folder...";', "synthetic")).toContain("dot-ellipsis");
});

test("two names for one concept in one surface fail", () => {
	const source = 'const a = "Choose a folder";\nconst b = "Next project";';
	expect(rulesOf(source, "synthetic")).toContain("concept-double-name");
});

test("a negating empty state without an instruction fails", () => {
	expect(rulesOf('const EMPTY_LINE = "No projects yet.";', "synthetic")).toContain("weak-empty");
});

test("a negating empty state paired with a hint passes weak-empty, even a descriptive hint", () => {
	const source = 'const spec = { title: "Notes", empty: "No notes yet.", hint: "Details appear here." };';
	expect(rulesOf(source, "synthetic")).not.toContain("weak-empty");
});

test("a negating empty state paired only with a title still reports weak-empty", () => {
	const source = 'const spec = { title: "Notes", empty: "No notes yet." };';
	expect(rulesOf(source, "synthetic")).toContain("weak-empty");
});

test("sibling labels on one row must share a case: Used / Limit / COST fails", () => {
	const source = [
		'const used = figure(doc, "Used");',
		'const limit = figure(doc, "Limit");',
		'const cost = figure(doc, "COST");',
	].join("\n");
	expect(rulesOf(source, "synthetic")).toContain("label-case-mismatch");
});

test("a uniform sentence-case sibling row passes", () => {
	const source = [
		'const used = figure(doc, "Used");',
		'const limit = figure(doc, "Limit");',
		'const cost = figure(doc, "Cost");',
	].join("\n");
	expect(findCopyIssues(source, "synthetic")).toEqual([]);
});

test("the corrected forms pass every rule", () => {
	const source = [
		'const next = text("button", "pick-action", "Open settings");',
		'const hint = "Choose a project…";',
		'const name = "Recent projects";',
		'const EMPTY_LINE = "No projects yet. Choose a project to get started.";',
	].join("\n");
	expect(findCopyIssues(source, "synthetic")).toEqual([]);
});

test("every mounted page module passes the copy lint", () => {
	const glob = new Bun.Glob("public/ui/*.js");
	const files = [...glob.scanSync({ cwd: root })]
		.filter((file) => !file.endsWith(".test.js"))
		.sort();
	files.push("public/index.html");
	expect(files.length).toBeGreaterThan(100);
	const issues = files.flatMap((file) => {
		const surface = file.replace(/^public\/(ui\/)?/, "").replace(/\.(js|html)$/, "");
		return findCopyIssues(readFileSync(root + file, "utf8"), surface);
	});
	expect(issues.map((issue) => `${issue.rule} ${issue.surface}:${issue.line} ${issue.text}`)).toEqual([]);
});
