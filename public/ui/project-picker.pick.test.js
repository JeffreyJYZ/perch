// Choosing a project: the recent row, the folder action and its disabled states, the
// router that opens the chooser, and every refusal or cancel path.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, textOf } from "./test-dom.js";
import { folderOf, entries, harness, installDom, restoreDom, settle } from "./project-picker.harness.js";
import { wrapPickerRouter } from "./project-picker.js";

beforeAll(installDom);
afterAll(restoreDom);

test("choosing a recent worktree calls session.new with that path", async () => {
  const h = harness(entries());
  h.picker.open(); await settle();
  h.picker.rows()[1].click(); await settle();
  expect(h.commands).toEqual([["session.new", { worktree: "/b/two" }]]);
  expect(h.picker.isOpen()).toBe(false);
});

test("cancel closes the chooser and calls nothing", async () => {
  const h = harness(entries());
  h.picker.open(); await settle();
  h.dialog.close();
  expect(h.picker.isOpen()).toBe(false);
  expect(h.commands).toEqual([]);
});

test("Choose a project… uses worktree.pick, then the same create command", async () => {
  const h = harness([], "/c/three");
  h.picker.open(); await settle();
  folderOf(h.dialog).click(); await settle();
  expect(h.invokes.some(([name]) => name === "worktree.pick")).toBe(true);
  expect(h.commands).toEqual([["session.new", { worktree: "/c/three" }]]);
});

test("the router opens the picker only for a plain New session", async () => {
  const h = harness();
  let passed = null;
  const router = wrapPickerRouter((name, payload) => { passed = [name, payload]; }, h.picker);
  router("session.new", {});
  expect(h.dialog.open).toBe(true);
  expect(passed).toBeNull();
  router("session.new", { worktree: "/x" });
  expect(passed).toEqual(["session.new", { worktree: "/x" }]);
});

test("a double click issues one pick and re-enables after settle", async () => {
  const h = harness();
  h.picker.open();
  await settle();
  const folder = folderOf(h.dialog);
  folder.click();
  folder.click();
  expect(h.invokes.filter(([name]) => name === "worktree.pick")).toHaveLength(1);
  expect(folder.disabled).toBe(true);
  await settle();
  expect(folder.disabled).toBe(false);
});

test("a refusal keeps the picker open and shows the muted reason line", async () => {
  const h = harness([], null, "panel could not open");
  h.picker.open();
  await settle();
  const folder = folderOf(h.dialog);
  folder.click();
  await settle();
  expect(h.picker.isOpen()).toBe(true);
  expect(textOf(all(h.dialog, "project-picker-note")[0])).toBe("Could not choose a project. panel could not open");
  expect(folder.disabled).toBe(false);
  expect(h.commands).toEqual([]);
});

test("a cancel leaves no note and re-enables the button", async () => {
  const h = harness();
  h.picker.open();
  await settle();
  const folder = folderOf(h.dialog);
  folder.click();
  await settle();
  expect(textOf(all(h.dialog, "project-picker-note")[0])).toBe("");
  expect(h.picker.isOpen()).toBe(true);
  expect(folder.disabled).toBe(false);
});

test("the button stays disabled until a slow pick settles", async () => {
  let finish;
  const h = harness([], null, "", () => new Promise((resolve) => { finish = resolve; }));
  h.picker.open();
  await settle();
  const folder = folderOf(h.dialog);
  folder.click();
  expect(folder.disabled).toBe(true);
  finish({ path: null });
  await settle();
  expect(folder.disabled).toBe(false);
});
