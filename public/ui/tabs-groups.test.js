// Group-close menu: close others / right / left / below. The pressed tab is never in
// the removed set, the strip never empties, and the recently-closed stack keeps order.
// No app launch, no cursor, no network — plain store and fake DOM.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, make } from "./test-dom.js";
import { harness, ids, storage } from "./tabs-harness.js";

let savedDocument;
beforeAll(() => { savedDocument = globalThis.document; globalThis.document = { createElement: make }; });
afterAll(() => { globalThis.document = savedDocument; });

const closed = (h) => JSON.parse(h.store.get("perch-crust:tabs:recent") ?? "[]");

test("close others leaves exactly the pressed tab", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s2" });
  await h.router("tab.close.others", { id: "s2" });
  expect(ids(h.host)).toEqual(["s2"]);
  expect(closed(h)).toEqual(["s1", "s3", "s4"]);
});

test("close to the right keeps left plus the pressed tab", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s2" });
  await h.router("tab.close.right", { id: "s2" });
  expect(ids(h.host)).toEqual(["s1", "s2"]);
  expect(closed(h)).toEqual(["s3", "s4"]);
});

test("close to the left keeps the pressed tab plus its right neighbour", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s2" });
  await h.router("tab.close.left", { id: "s2" });
  expect(ids(h.host)).toEqual(["s2", "s3", "s4"]);
  expect(closed(h)).toEqual(["s1"]);
});

test("close below keeps the ones above", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s3" });
  await h.router("tab.close.below", { id: "s3" });
  expect(ids(h.host)).toEqual(["s1", "s2", "s3"]);
  expect(closed(h)).toEqual(["s4"]);
});

test("a group close never removes the last remaining tab", async () => {
  const h = harness({ ids: ["s1"], activeId: "s1" });
  await h.router("tab.close.others", { id: "s1" });
  await h.router("tab.close.right", { id: "s1" });
  await h.router("tab.close.left", { id: "s1" });
  expect(ids(h.host)).toEqual(["s1"]);
  expect(h.stopped).toBe(0);
  expect(h.active).toBe("s1");
});

test("group close activates the pressed tab when the old active was removed", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s4" });
  await h.router("tab.close.right", { id: "s2" });
  expect(h.opened).toEqual(["s2"]);
  expect(h.active).toBe("s2");
  expect(ids(h.host)).toEqual(["s1", "s2"]);
});

test("reopen restores the nearest closed neighbour first after a group close", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s2" });
  await h.router("tab.close.right", { id: "s2" });
  await h.router("tab.reopen", {});
  expect(ids(h.host)).toEqual(["s1", "s2", "s3"]);
});

test("the overflow menu lists all four rows and routes the pressed one", async () => {
  const h = harness({ ids: ["s1", "s2", "s3", "s4"], activeId: "s2" });
  const overflow = all(h.host, "tab-overflow")[0];
  expect(overflow.getAttribute("aria-label")).toBe("Close tabs");
  overflow.click();
  const rows = all(h.host, "tab-menu-item");
  expect(rows.map((row) => row.getAttribute("data-close-group"))).toEqual([
    "others", "right", "left", "below",
  ]);
  expect(rows.map((row) => row.textContent)).toEqual([
    "Close others", "Close to the right", "Close to the left", "Close below",
  ]);
  rows[1].click(); // Close to the right
  expect(ids(h.host)).toEqual(["s1", "s2"]);
  expect(all(h.host, "tab-menu-item")).toHaveLength(0);
});

test("the group store refuses an unknown kind without touching the strip", async () => {
  const s = storage(["s1", "s2", "s3"]);
  const { createTabStore } = await import("./tabs-store.js");
  const store = createTabStore(s);
  expect(store.closeGroup("s2", "nope")).toEqual({ next: null, closed: false, removed: [] });
  expect(store.open).toEqual(["s1", "s2", "s3"]);
});
