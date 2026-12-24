// Session tab layout modes: compact menu, hidden keyboard routes, strip restore.
// Fake DOM and fake bridge only; no app launch, no cursor and no network.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { mount, wrapTabsRouter } from "./tabs.js";
import { mount as mountKeys } from "./keys.js";
import { mountTabStripAppearance, tabStripOf } from "./tabs-modes.js";

const SESSIONS = [
  { id: "s1", title: "One" },
  { id: "s2", title: "Two" },
  { id: "s3", title: "Three" },
];
const storage = (ids) => {
  const map = new Map([["perch-crust:tabs:open", JSON.stringify(ids)]]);
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
  };
};
let savedDocument;
beforeEach(() => { savedDocument = globalThis.document; globalThis.document = { createElement: make }; });
afterEach(() => { globalThis.document = savedDocument; });

function harness({ tabStrip = "strip", ids = ["s1", "s2", "s3"] } = {}) {
  let active = "s1";
  const listeners = new Set();
  const opened = [];
  const calls = [];
  const emit = (keys) => { for (const fn of Array.from(listeners)) fn(keys); };
  const state = {
    settings: { tabStrip },
    get(key) {
      if (key === "sessions") return SESSIONS;
      if (key === "activeId") return active;
      if (key === "turn") return "idle";
      if (key === "settings") return state.settings;
      return undefined;
    },
    patch(values) { if ("activeId" in values) active = values.activeId; emit(Object.keys(values)); },
  };
  const ctx = {
    state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    command(name, args) { calls.push([name, args]); return router(name, args); },
  };
  const host = make("div");
  host.id = "tab-strip";
  const tabs = mount(host, ctx, {
    openSession: async (id) => { opened.push(id); active = id; emit(["activeId"]); },
    storage: storage(ids),
  });
  let router = (name, args) => calls.push([name, args]);
  router = wrapTabsRouter(router, tabs);
  const keyTarget = {
    addEventListener(type, fn) { if (type === "keydown") keyTarget.fn = fn; },
    removeEventListener() {},
  };
  mountKeys(keyTarget, ctx, {});
  const appearance = mountTabStripAppearance(ctx);
  const select = all(appearance.element, "field-input")[0];
  const fire = (key, mods = {}) => keyTarget.fn({
    key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false,
    preventDefault() {}, ...mods,
  });
  return { host, tabs, appearance, select, calls, opened, fire, get active() { return active; } };
}

test("an unknown mode normalizes to strip", () => {
  expect(tabStripOf("compact")).toBe("compact");
  expect(tabStripOf("bogus")).toBe("strip");
});

test("compact renders one title and 3 open for three sessions; its menu activates a session", () => {
  const h = harness({ tabStrip: "compact" });
  expect(all(h.host, "tab")).toHaveLength(0);
  expect(all(h.host, "tab-compact-title")).toHaveLength(1);
  expect(textOf(all(h.host, "tab-compact-title")[0])).toBe("One");
  expect(textOf(all(h.host, "tab-compact-count")[0])).toBe("3 open");
  all(h.host, "tab-compact-more")[0].fire("click");
  const items = all(h.host, "tab-menu-item").map((item) => item.getAttribute("data-tab-id"));
  expect(items).toEqual(["s2", "s3"]);
  all(h.host, "tab-menu-item")[0].fire("click");
  expect(h.opened.at(-1)).toBe("s2");
  expect(h.active).toBe("s2");
});

test("hidden removes the strip from layout and mod+2 still activates the second session", () => {
  const h = harness({ tabStrip: "hidden" });
  expect(h.host.hidden).toBe(true);
  expect(h.host.getAttribute("hidden")).toBe("");
  expect(h.host.children).toHaveLength(0);
  h.fire("2", { metaKey: true });
  expect(h.opened.at(-1)).toBe("s2");
  h.fire("w", { metaKey: true });
  expect(h.calls.some(([name]) => name === "tab.close")).toBe(true);
});

test("strip restores the full row and hidden removes it again immediately", () => {
  const h = harness({ tabStrip: "hidden" });
  expect(h.host.children).toHaveLength(0);
  h.select.value = "strip";
  h.select.fire("change");
  expect(h.host.hidden).toBe(false);
  expect(all(h.host, "tab")).toHaveLength(3);
  h.select.value = "hidden";
  h.select.fire("change");
  expect(h.host.hidden).toBe(true);
  expect(h.host.children).toHaveLength(0);
});

test("switching modes saves only compact or hidden; strip sends no key at all", () => {
  const h = harness({ tabStrip: "strip" });
  expect(h.appearance.read()).toEqual({});
  h.select.value = "compact";
  h.select.fire("change");
  expect(h.calls.at(-1)).toEqual(["settings.save", { tabStrip: "compact" }]);
  expect(h.appearance.read()).toEqual({ tabStrip: "compact" });
  expect(textOf(all(h.host, "tab-compact-count")[0])).toBe("3 open");
  h.select.value = "strip";
  h.select.fire("change");
  expect(h.calls.at(-1)).toEqual(["settings.save", {}]);
  expect(h.appearance.read()).toEqual({});
  expect(all(h.host, "tab")).toHaveLength(3);
});
