// The chooser's chrome and list rendering, with no app launch and no network: the
// dialog head, the empty copy, the folder action's size, keyboard trap, relative
// time, and the rows a recent-worktree answer produces.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { NOW, entries, harness, installDom, restoreDom, TITLE } from "./project-picker.harness.js";
import { relativeTime } from "./project-picker.js";

beforeAll(installDom);
afterAll(restoreDom);

const CSS = readFileSync(new URL("./project-picker.css", import.meta.url), "utf8");
const CHROME = readFileSync(new URL("./dialog-chrome.css", import.meta.url), "utf8");
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("the chooser head is dialogHead: sentence case, 28px close, 32px row", () => {
	const h = harness();
	h.picker.open();
	expect(h.dialog.tagName).not.toBe("dialog");
	expect(h.dialog.getAttribute("role")).toBe("dialog");
	const head = find(h.dialog, "p-dialog-head");
	expect(textOf(find(head, "p-dialog-title"))).toBe(TITLE);
	expect(textOf(find(head, "p-dialog-close"))).toBe("×");
	expect(all(h.host, "p-backdrop")).toHaveLength(1);
	const heading = all(h.dialog, "p-dialog-title")[0];
	expect(heading.id).toBe("project-picker-title");
	expect(CHROME).not.toMatch(/\.p-dialog-title[^}]*text-transform:\s*uppercase/);
	expect(CHROME).toContain("inline-size: var(--p-row-sm)");
	expect(CHROME).toContain("block-size: var(--p-row-sm)");
	expect(CHROME).toContain("height: var(--p-row-md)");
	expect(CHROME).toContain("padding-inline: var(--p-space-4)");
	expect(textOf(h.dialog)).toContain("Choose a project…");
});

test("an empty project list shows the shared empty copy above the action", () => {
	const h = harness();
	h.picker.open();
	const empty = find(h.dialog, "project-empty");
	expect(empty.hidden).toBe(false);
	expect(textOf(find(empty, "p-empty-copy"))).toBe(
		"No projects yet. A project groups the sessions in one directory; open one to start.",
	);
	expect(textOf(find(empty, "p-empty-hint"))).toBe("Recent projects appear here once one is open.");
	const body = find(h.dialog, "p-panel-body");
	expect(body.children.indexOf(empty)).toBeLessThan(body.children.indexOf(find(h.dialog, "project-folder")));
});

test("the action is sized to its label, not a full-width banner", () => {
	const rule = CSS.slice(CSS.indexOf(".project-folder {"), CSS.indexOf("}", CSS.indexOf(".project-folder {")));
	expect(rule).toContain("inline-size: auto");
	expect(rule).toContain("align-self: flex-start");
	expect(rule).not.toContain("inline-size: 100%");
});

test("the shared panel traps Tab and closes on Escape", () => {
	const h = harness();
	h.picker.open();
	expect(h.picker.isOpen()).toBe(true);
	h.dialog.fire("keydown", { key: "Tab" });
	expect(all(h.dialog, "p-dialog-close")[0].focused).toBe(true);
	h.dialog.fire("keydown", { key: "Escape" });
	expect(h.picker.isOpen()).toBe(false);
	// Dismissal hides the host too, or its veil keeps painting over the app.
	expect(h.host.hidden).toBe(true);
});

test("a backdrop click closes the chooser and hides the host veil", () => {
	const h = harness();
	h.picker.open();
	expect(h.host.hidden).toBe(false);
	all(h.host, "p-backdrop")[0].fire("click", {});
	expect(h.picker.isOpen()).toBe(false);
	expect(h.host.hidden).toBe(true);
});

test("relative time keeps short spans short and rolls over to days", () => {
  expect([0, 3 * 60_000, 2 * 3_600_000, 7 * 24 * 3_600_000].map((d) => relativeTime(NOW - d, NOW)))
    .toEqual(["just now", "3m ago", "2h ago", "7d ago"]);
});

test("the picker lists two worktrees once each with path and relative time", async () => {
  const h = harness(entries());
  h.picker.open();
  await settle();
  const rows = h.picker.rows();
  expect(rows).toHaveLength(2);
  expect(all(rows[0], "project-name").map(textOf)).toEqual(["one"]);
  expect(textOf(all(rows[0], "project-path")[0])).toBe("/a/one");
  expect([textOf(all(rows[0], "project-time")[0]), textOf(all(rows[1], "project-time")[0])]).toEqual(["2m ago", "7d ago"]);
});

test("the starred default worktree is listed first and marked Default", async () => {
  const h = harness(entries());
  h.settings.defaultWorktree = "/b/two";
  h.picker.open();
  await settle();
  const rows = h.picker.rows();
  expect(textOf(all(rows[0], "project-path")[0])).toBe("/b/two");
  expect(textOf(rows[0])).toContain("Default");
  expect(textOf(all(rows[1], "project-path")[0])).toBe("/a/one");
});
