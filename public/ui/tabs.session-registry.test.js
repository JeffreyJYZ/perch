// Boot registration at the real command queue: both `session.new` actions resolve before
// the strip mounts, so the app-level open set queues both and the mount flushes them in
// one batch. Stored ids from earlier runs are pruned before the first render.
// No app launch, no cursor, no network: fake bridge, fake state, fake DOM.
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
import { invoke as bridgeInvoke } from "./app-bridge.js";
import { createCommander } from "./commands.js";
import { wrapRouter } from "./deeplink.js";
import { mount } from "./tabs.js";
import { openSet, trackOpenedSession } from "./open-set.js";
import { OPEN_KEY } from "./tabs-store.js";

function storage(ids) {
  const map = new Map([[OPEN_KEY, JSON.stringify(ids)]]);
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    get: (key) => map.get(key),
  };
}

function rig({ stored = [] } = {}) {
  openSet.reset();
  const data = { sessions: [], activeId: null, turn: "idle", settings: null };
  const listeners = new Set();
  const emit = (keys) => { for (const fn of Array.from(listeners)) fn(keys); };
  const state = {
    get: (key) => data[key],
    set(key, value) { if (data[key] !== value) { data[key] = value; emit([key]); } },
    patch(values) {
      const changed = [];
      for (const [key, value] of Object.entries(values)) {
        if (data[key] !== value) { data[key] = value; changed.push(key); }
      }
      if (changed.length) emit(changed);
    },
  };
  const ctx = { state, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
  const store = storage(stored);
  const calls = [];
  let seq = 0;
  data.byId = {};
  const refreshSessions = async () => state.set("sessions", Object.values(data.byId));
  const invoke = async (name, args = {}) => {
    calls.push([name, args]);
    if (name === "session.new") {
      const meta = { id: `new-${++seq}`, title: `Session ${seq}`, worktree: args.worktree };
      data.byId[meta.id] = meta;
      trackOpenedSession(name, meta, openSet); // app.js's invoke hook
      return meta;
    }
    if (name === "session.open") {
      const answer = { meta: data.byId[args.id] ?? { id: args.id, title: args.id }, items: [], queue: [] };
      trackOpenedSession(name, answer, openSet);
      return answer;
    }
    if (name === "session.list") return Object.values(data.byId);
    return undefined;
  };
  const openSession = async (id) => state.patch({ activeId: id });
  // The real command queue, with no strip mounted yet: wrapTabsRouter is a no-op here.
  const router = wrapRouter(createCommander({
    ctx, invoke, note() {}, controls: {}, applyTheme() {}, refreshSessions, openSession,
    crust: {}, warn() {},
  }), { invoke, refreshSessions, openSession });
  const host = make("div");
  const ids = () => all(host, "tab").map((tab) => tab.getAttribute("data-tab-id"));
  return { ctx, state, data, store, host, router, ids, calls };
}

async function bootCreates(h) {
  // The seam dispatches both actions in one tick, without awaiting the first.
  const first = h.router("session.new", { worktree: "/work" });
  const second = h.router("session.new", { worktree: "/work" });
  await Promise.all([first, second]);
  expect(openSet.pending).toEqual(["new-1", "new-2"]); // both queued before mount
}

test("the app bridge registers every resolved create, before any strip exists", async () => {
  openSet.reset();
  const savedWindow = globalThis.window;
  globalThis.window = { crust: { invoke: async () => ({ id: "bridge-1" }) } };
  try {
    await bridgeInvoke({ state: {} }, "session.new", { worktree: "/work" });
    expect(openSet.pending).toEqual(["bridge-1"]);
  } finally {
    globalThis.window = savedWindow;
  }
});

test("two creates resolved before mount make two tabs and a visible strip", async () => {
  const h = rig();
  await bootCreates(h);
  mount(h.host, h.ctx, { storage: h.store, openSet });
  // Both creates were issued before mount through the real command queue.
  expect(h.ids()).toEqual(["new-1", "new-2"]);
  expect(h.host.hidden).toBe(false);
  expect(textOf(all(h.host, "tab-label")[1])).toBe("Session 2");
});

test("stale persisted ids are pruned before the first render", async () => {
  const h = rig({ stored: ["gone-1", "gone-2"] });
  mount(h.host, h.ctx, { storage: h.store, openSet });
  // Nothing resolved and neither stored id names a live session: no fake strip.
  expect(h.ids()).toEqual([]);
  expect(JSON.parse(h.store.get(OPEN_KEY))).toEqual([]);
});

test("a create that resolves after mount registers once, in order", async () => {
  const h = rig();
  mount(h.host, h.ctx, { storage: h.store, openSet });
  await h.router("session.new", { worktree: "/work" });
  await h.router("session.new", { worktree: "/work" });
  expect(h.ids()).toEqual(["new-1", "new-2"]);
});

test("closing the active tab still picks its neighbour", async () => {
  const h = rig();
  await bootCreates(h);
  const opened = [];
  const tabs = mount(h.host, h.ctx, {
    storage: h.store, openSet, openSession: async (id) => opened.push(id),
  });
  await tabs.close("new-2");
  expect(opened).toEqual(["new-1"]);
  expect(h.ids()).toEqual(["new-1"]);
});
