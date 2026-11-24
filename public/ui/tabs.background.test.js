// Move to background: the tab leaves the strip, the session does not. No app launch,
// no network — plain tab store and the same fake DOM the other tab tests use.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, make } from "./test-dom.js";

let savedDocument;
beforeAll(() => {
  savedDocument = globalThis.document;
  globalThis.document = { createElement: make };
});
afterAll(() => {
  globalThis.document = savedDocument;
});
import { mount, wrapTabsRouter } from "./tabs.js";

function storage(ids) {
  const map = new Map([["perch-crust:tabs:open", JSON.stringify(ids)]]);
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function harness() {
  const listeners = new Set();
  let active = "s1";
  let stopped = 0;
  const opened = [];
  const routed = [];
  const sessions = [
    { id: "s1", title: "One" },
    { id: "s2", title: "Two" },
  ];
  const state = {
    get(key) {
      if (key === "sessions") return sessions;
      if (key === "activeId") return active;
      return undefined;
    },
    patch() {},
  };
  const ctx = {
    state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const host = make("div");
  const tabs = mount(host, ctx, {
    openSession: async (id) => {
      opened.push(id);
      active = id;
    },
    stopPoll: () => (stopped += 1),
    storage: storage(["s1", "s2"]),
  });
  const router = wrapTabsRouter((name, payload) => routed.push([name, payload]), tabs);
  return {
    host,
    tabs,
    ctx,
    router,
    opened,
    routed,
    get stopped() {
      return stopped;
    },
  };
}

const ids = (host) => all(host, "tab").map((tab) => tab.getAttribute("data-tab-id"));

test("backgrounding removes the tab but the session stays in state", async () => {
  const h = harness();
  await h.router("tab.background", { id: "s1" });
  expect(ids(h.host)).toEqual(["s2"]);
  expect(h.ctx.state.get("sessions")).toHaveLength(2);
  expect(h.stopped).toBe(0);
  expect(h.routed.some(([name]) => name === "session.delete")).toBe(false);
  expect(h.opened).toEqual([]);
});

test("a backgrounded session reopens into the strip from the rail", async () => {
  const h = harness();
  await h.router("tab.background", { id: "s1" });
  h.tabs.add("s1"); // the rail's session.open reaches tabs.add
  expect(ids(h.host)).toEqual(["s2", "s1"]);
});

test("the ⋯ control and the tab's right-click both background", async () => {
  const h = harness();
  const more = all(h.host, "tab-more")[0];
  expect(more.getAttribute("aria-label")).toBe("Move One to background");
  more.click();
  expect(ids(h.host)).toEqual(["s2"]);
  const right = harness();
  all(right.host, "tab")[0].fire("contextmenu");
  expect(ids(right.host)).toEqual(["s2"]);
  expect(right.stopped).toBe(0);
});

test("the palette exposes a Move to background row", async () => {
  const source = await Bun.file(new URL("./palette-actions.js", import.meta.url)).text();
  expect(source).toContain('command: "tab.background"');
});
