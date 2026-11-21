// Reorder: native HTML drag-and-drop on the tab, with Alt+Shift+Left/Right as the
// keyboard path. Both write the same persisted store order, so reorder is not mouse-only.
// No app launch, no cursor, no network — plain store and fake DOM.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, make } from "./test-dom.js";
import { harness, ids } from "./tabs-harness.js";

let savedDocument;
beforeAll(() => { savedDocument = globalThis.document; globalThis.document = { createElement: make }; });
afterAll(() => { globalThis.document = savedDocument; });

const order = (h) => JSON.parse(h.store.get("perch-crust:tabs:open") ?? "[]");
const chord = { altKey: true, shiftKey: true };

test("a drag from index 0 to 2 reorders the state and persists it", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  const [first, , third] = all(h.host, "tab");
  third.getBoundingClientRect = () => ({ left: 0, width: 100 });
  first.fire("dragstart", { dataTransfer: { setData() {} } });
  third.fire("dragover", { clientX: 90 });
  third.fire("drop", { clientX: 90 });
  expect(ids(h.host)).toEqual(["s2", "s3", "s1"]);
  expect(order(h)).toEqual(["s2", "s3", "s1"]);
});

test("dragend clears the lift and drop-marker classes", () => {
  const h = harness({ ids: ["s1", "s2"], activeId: "s1" });
  const [first, second] = all(h.host, "tab");
  second.getBoundingClientRect = () => ({ left: 0, width: 100 });
  first.fire("dragstart", { dataTransfer: { setData() {} } });
  second.fire("dragover", { clientX: 90 });
  expect(all(h.host, "tab")[0].classList.contains("dragging")).toBe(true);
  expect(second.classList.contains("drop-after")).toBe(true);
  first.fire("dragend");
  expect(all(h.host, "tab")[0].classList.contains("dragging")).toBe(false);
  expect(second.classList.contains("drop-after")).toBe(false);
});

test("Alt+Shift+Right moves the active tab one place and announces it", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  h.fireKey("ArrowRight", chord);
  expect(ids(h.host)).toEqual(["s2", "s1", "s3"]);
  expect(order(h)).toEqual(["s2", "s1", "s3"]);
  expect(h.status()).toContain("position 2");
});

test("Alt+Shift+Left moves the active tab back one place", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s2" });
  h.fireKey("ArrowLeft", chord);
  expect(ids(h.host)).toEqual(["s2", "s1", "s3"]);
});

test("keyboard reorder clamps at both ends", () => {
  const left = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  left.fireKey("ArrowLeft", chord);
  expect(ids(left.host)).toEqual(["s1", "s2", "s3"]);
  const right = harness({ ids: ["s1", "s2", "s3"], activeId: "s3" });
  right.fireKey("ArrowRight", chord);
  expect(ids(right.host)).toEqual(["s1", "s2", "s3"]);
});

test("plain arrows and wrong modifiers cannot reorder", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  h.fireKey("ArrowRight");
  h.fireKey("ArrowRight", { altKey: true });
  h.fireKey("ArrowRight", { shiftKey: true });
  expect(ids(h.host)).toEqual(["s1", "s2", "s3"]);
});

test("the document keydown listener provides the same keyboard path", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  h.fireDocKey("ArrowRight", chord);
  expect(ids(h.host)).toEqual(["s2", "s1", "s3"]);
});

test("tab.move and tab.moveActive route through the same store", () => {
  const h = harness({ ids: ["s1", "s2", "s3"], activeId: "s1" });
  h.router("tab.move", { from: 0, to: 1 });
  expect(ids(h.host)).toEqual(["s2", "s1", "s3"]);
  h.router("tab.moveActive", { direction: 1 });
  expect(ids(h.host)).toEqual(["s2", "s3", "s1"]);
});
