// The View → Sidebar row must run the toggleSidebar chord's own rail flip, not a second body.
// No DOM, no app launch, no network: the controls' app element carries the dataset.
import { expect, test } from "bun:test";
import { dispatch } from "./keys-actions.js";
import { createMenuNav } from "./menu-nav.js";

function navFor(app) {
  return createMenuNav({ ctx: {}, controls: { app }, openSession() {} });
}

test("the Sidebar row flips the rail exactly as the chord does, twice", () => {
  const viaRow = { dataset: {} };
  const viaChord = { dataset: {} };
  const nav = navFor(viaRow);

  expect(nav("sidebar.toggle")).toBe(true);
  dispatch("toggleSidebar", {}, {}, { app: viaChord });
  expect(viaRow.dataset.sidebar).toBe("hidden");
  expect(viaRow.dataset.sidebar).toBe(viaChord.dataset.sidebar);

  nav("sidebar.toggle");
  dispatch("toggleSidebar", {}, {}, { app: viaChord });
  expect(viaRow.dataset.sidebar).toBeUndefined();
  expect(viaRow.dataset.sidebar).toBe(viaChord.dataset.sidebar);
});

test("a missing app element is harmless from either entry point", () => {
  const nav = navFor(undefined);
  expect(nav("sidebar.toggle")).toBe(true);
  expect(() => dispatch("toggleSidebar", {}, {}, {})).not.toThrow();
});
