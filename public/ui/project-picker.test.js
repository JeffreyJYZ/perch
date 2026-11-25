// Picker DOM and routing, with no app launch and no network: the backend answer
// is injected into ctx.invoke, and the native <dialog> is stubbed on the fake DOM.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";

let savedDocument;
beforeAll(() => {
  savedDocument = globalThis.document;
  globalThis.document = { createElement: make };
});
afterAll(() => {
  globalThis.document = savedDocument;
});
import { mount, relativeTime, wrapPickerRouter } from "./project-picker.js";

const CSS = readFileSync(new URL("./project-picker.css", import.meta.url), "utf8");
const NOW = 1_700_000_000_000;
const settle = () => new Promise((resolve) => setImmediate(resolve));

function harness(entries = [], picked = null, reason = "", pickFn = null) {
  const commands = [];
  const invokes = [];
  const settings = {};
  const ctx = {
    state: { get: (key) => (key === "settings" ? settings : undefined) },
    invoke: async (name, args) => {
      invokes.push([name, args]);
      if (name === "worktree.recent") return { ok: true, entries };
      if (name === "worktree.pick") {
        if (pickFn) return pickFn();
        return reason ? { path: picked, reason } : { path: picked };
      }
      return undefined;
    },
    command: (name, payload) => commands.push([name, payload]),
  };
  const host = make("div");
  const picker = mount(host, ctx, { now: () => NOW });
  const dialog = host.children[0];
  dialog.open = false;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.fire("close");
  };
  return { host, picker, dialog, commands, invokes, settings };
}

test("the pick screen leaves a real dialog over the scrim, with title, list and one action", () => {
	const h = harness();
	h.picker.open();
	expect(h.host.hidden).toBe(false);
	expect(h.dialog.open).toBe(true);
	expect(h.host.children[0]).toBe(h.dialog); // scrim host first, dialog in its top layer
	expect(textOf(h.dialog)).toContain("New session");
	expect(textOf(h.dialog)).toContain("Choose a project…");
	expect(all(h.dialog, "project-list")).toHaveLength(1);
	expect(all(h.dialog, "project-folder")).toHaveLength(1);
	expect(CSS).toContain("dialog.project-dialog[open] {\n\tdisplay: block;");
});

const entries = () => [
  { worktree: "/a/one", title: "One", at: NOW - 120_000 },
  { worktree: "/a/one", title: "duplicate", at: NOW },
  { worktree: "/b/two", title: "Two", at: NOW - 7 * 24 * 3_600_000 },
];

test("relative time keeps short spans short and rolls over to days", () => {
  expect(relativeTime(NOW, NOW)).toBe("just now");
  expect(relativeTime(NOW - 3 * 60_000, NOW)).toBe("3m ago");
  expect(relativeTime(NOW - 2 * 3_600_000, NOW)).toBe("2h ago");
  expect(relativeTime(NOW - 7 * 24 * 3_600_000, NOW)).toBe("7d ago");
});

test("the picker lists two worktrees once each with path and relative time", async () => {
  const h = harness(entries());
  h.picker.open();
  await settle();
  const rows = h.picker.rows();
  expect(rows).toHaveLength(2);
  expect(all(rows[0], "project-name").map(textOf)).toEqual(["one"]);
  expect(textOf(all(rows[0], "project-path")[0])).toBe("/a/one");
  expect(textOf(all(rows[0], "project-time")[0])).toBe("2m ago");
  expect(textOf(all(rows[1], "project-time")[0])).toBe("7d ago");
});

test("choosing a recent worktree calls session.new with that path", async () => {
  const h = harness(entries());
  h.picker.open();
  await settle();
  h.picker.rows()[1].click();
  await settle();
  expect(h.commands).toEqual([["session.new", { worktree: "/b/two" }]]);
  expect(h.picker.isOpen()).toBe(false);
});

test("cancel closes the dialog and calls nothing", async () => {
  const h = harness(entries());
  h.picker.open();
  await settle();
  h.dialog.close(); // native modals fire this on Esc; no session is created
  expect(h.picker.isOpen()).toBe(false);
  expect(h.commands).toEqual([]);
});

test("Choose a project… uses worktree.pick, then the same create command", async () => {
  const h = harness([], "/c/three");
  h.picker.open();
  await settle();
  all(h.dialog, "project-folder")[0].click();
  await settle();
  expect(h.invokes.some(([name]) => name === "worktree.pick")).toBe(true);
  expect(h.commands).toEqual([["session.new", { worktree: "/c/three" }]]);
});

test("the router opens the picker only for a plain New session", async () => {
  const h = harness();
  let passed = null;
  const router = wrapPickerRouter((name, payload) => {
    passed = [name, payload];
  }, h.picker);
  router("session.new", {});
  expect(h.dialog.open).toBe(true);
  expect(passed).toBeNull();
  router("session.new", { worktree: "/x" });
  expect(passed).toEqual(["session.new", { worktree: "/x" }]);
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

test("a double click issues one pick and re-enables after settle", async () => {
  const h = harness();
  h.picker.open();
  await settle();
  const folder = all(h.dialog, "project-folder")[0];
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
  const folder = all(h.dialog, "project-folder")[0];
  folder.click();
  await settle();
  expect(h.picker.isOpen()).toBe(true);
  expect(textOf(all(h.dialog, "project-picker-note")[0])).toBe(
    "Could not choose a project. panel could not open",
  );
  expect(folder.disabled).toBe(false);
  expect(h.commands).toEqual([]);
});

test("a cancel leaves no note and re-enables the button", async () => {
  const h = harness();
  h.picker.open();
  await settle();
  const folder = all(h.dialog, "project-folder")[0];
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
  const folder = all(h.dialog, "project-folder")[0];
  folder.click();
  expect(folder.disabled).toBe(true);
  finish({ path: null });
  await settle();
  expect(folder.disabled).toBe(false);
});
