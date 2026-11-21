// Session registration at the screen-seam path: two `session.new` commands make two
// tabs, newest active, and an open of an already-open session cannot duplicate one.
// No app launch, no cursor, no network: fake state, store and DOM only.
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
import { mount, wrapTabsRouter } from "./tabs.js";

function harness({ tabStrip } = {}) {
  const data = { sessions: [], activeId: null, settings: tabStrip ? { tabStrip } : null };
  const listeners = new Set();
  const emit = (keys) => { for (const fn of Array.from(listeners)) fn(keys); };
  const state = {
    get: (key) => data[key],
    set(key, value) {
      if (data[key] === value) return;
      data[key] = value;
      emit([key]);
    },
    patch(values) {
      const changed = [];
      for (const [key, value] of Object.entries(values)) {
        if (data[key] !== value) { data[key] = value; changed.push(key); }
      }
      if (changed.length) emit(changed);
    },
  };
  const ctx = { state, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
  const host = make("div");
  let seq = 0;
  const opened = [];
  const tabs = mount(host, ctx, {
    openSession: async (id) => { opened.push(id); state.patch({ activeId: id }); },
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
  });
  state.set("sessions", []); // boot seed: an empty list is still a sessions event
  // The seam's path: session.new remembers its meta before its open; the first open
  // loses the switch race and never reaches tabs.add. Registration is from the list.
  const router = wrapTabsRouter(async (name, payload = {}) => {
    if (name === "session.new") {
      const meta = { id: `new-${++seq}`, title: `Session ${seq}` };
      state.set("sessions", [meta, ...data.sessions]);
      if (seq > 1) state.patch({ activeId: meta.id });
      return;
    }
    if (name === "session.open") {
      state.patch({ activeId: payload.id });
      tabs.add(payload.id);
    }
  }, tabs);
  const ids = () => all(host, "tab").map((tab) => tab.getAttribute("data-tab-id"));
  const selected = () => all(host, "tab")
    .filter((tab) => tab.getAttribute("aria-selected") === "true")
    .map((tab) => tab.getAttribute("data-tab-id"));
  return { host, tabs, router, state, data, opened, ids, selected };
}

async function openTwo(h) {
  await h.router("session.new", { worktree: "/work" });
  await h.router("session.new", { worktree: "/work" });
}

test("two session.new actions through the seam path make two tabs, newest selected", async () => {
  const h = harness();
  await openTwo(h);
  expect(h.ids()).toEqual(["new-1", "new-2"]);
  expect(h.selected()).toEqual(["new-2"]);
  expect(textOf(all(h.host, "tab-label")[1])).toBe("Session 2");
});

test("a duplicate open of an already-open session never adds a second tab", async () => {
  const h = harness();
  await openTwo(h);
  await h.router("session.open", { id: "new-1" });
  await h.router("session.open", { id: "new-1" });
  expect(h.ids()).toEqual(["new-1", "new-2"]);
});

test("strip shows both tabs, compact shows the count, hidden keeps the setting", async () => {
  const strip = harness();
  await openTwo(strip);
  expect(all(strip.host, "tab")).toHaveLength(2);
  const compact = harness({ tabStrip: "compact" });
  await openTwo(compact);
  expect(all(compact.host, "tab")).toHaveLength(0);
  expect(textOf(all(compact.host, "tab-compact-count")[0])).toBe("2 open");
  const hidden = harness({ tabStrip: "hidden" });
  await openTwo(hidden);
  expect(hidden.host.hidden).toBe(true);
  expect(hidden.host.children).toHaveLength(0);
});

test("closing the active tab picks its neighbour; a deleted session drops its tab", async () => {
  const h = harness();
  await openTwo(h);
  await h.tabs.close("new-2");
  expect(h.opened.at(-1)).toBe("new-1");
  expect(h.ids()).toEqual(["new-1"]);
  h.state.set("sessions", h.data.sessions.filter((session) => session.id !== "new-1"));
  expect(h.ids()).toEqual([]);
});

test("a plain list refresh never turns stored sessions into tabs", async () => {
  const h = harness();
  const old = [{ id: "old-1", title: "Old" }, { id: "old-2", title: "Older" }];
  h.state.set("sessions", old); // boot seed
  expect(h.ids()).toEqual([]);
  h.state.set("sessions", old.slice().reverse()); // later retitle refresh
  expect(h.ids()).toEqual([]);
  h.tabs.expectNew();
  h.state.set("sessions", [{ id: "fresh", title: "Fresh" }, ...old]);
  expect(h.ids()).toEqual(["fresh"]);
});
