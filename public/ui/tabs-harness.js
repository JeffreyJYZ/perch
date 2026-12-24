// Shared fake-DOM harness for the tabs lane. No app launch, no cursor, no network.
import { all, make } from "./test-dom.js";
import { mount, wrapTabsRouter } from "./tabs.js";

export const SESSIONS = [
  { id: "s1", title: "One" },
  { id: "s2", title: "Two" },
  { id: "s3", title: "Three" },
  { id: "s4", title: "Four" },
];

export function storage(ids = []) {
  const map = new Map();
  if (ids.length) map.set("perch-crust:tabs:open", JSON.stringify(ids));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    get: (key) => map.get(key),
  };
}

export function harness({ activeId = "s1", ids = ["s1", "s2", "s3", "s4"] } = {}) {
  let active = activeId;
  const listeners = new Set();
  const opened = [];
  const routed = [];
  let stopped = 0;
  const emit = (keys) => {
    for (const fn of Array.from(listeners)) fn(keys);
  };
  const state = {
    get(key) {
      if (key === "sessions") return SESSIONS;
      if (key === "activeId") return active;
      if (key === "turn") return "idle";
      return undefined;
    },
    patch(values) {
      if ("activeId" in values) active = values.activeId;
      emit(Object.keys(values));
    },
  };
  const ctx = { state, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
  const store = storage(ids);
  const host = make("div");
  const docKey = {};
  globalThis.document = {
    createElement: make,
    addEventListener(type, fn) { if (type === "keydown") docKey.fn = fn; },
  };
  const tabs = mount(host, ctx, {
    openSession: async (id) => { opened.push(id); active = id; emit(["activeId"]); },
    stopPoll: () => (stopped += 1),
    storage: store,
  });
  const router = wrapTabsRouter((name, payload) => routed.push([name, payload]), tabs);
  const key = (keyName, mods = {}) => ({
    key: keyName, altKey: false, shiftKey: false, metaKey: false, ctrlKey: false,
    preventDefault() {}, ...mods,
  });
  return {
    host, tabs, ctx, router, store, opened, routed, docKey,
    get active() { return active; },
    get stopped() { return stopped; },
    fireKey: (name, mods) => host.fire("keydown", key(name, mods)),
    fireDocKey: (name, mods) => docKey.fn?.(key(name, mods)),
    status: () => all(host, "sr-only").map((node) => node.textContent).join(""),
  };
}

export const ids = (host) => all(host, "tab").map((tab) => tab.getAttribute("data-tab-id"));
