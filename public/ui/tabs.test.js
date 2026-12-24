// Tab strip and its chords. No app launch, no cursor, no network: plain store + fake DOM.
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
import { mount as mountKeys } from "./keys.js";

const SESSIONS = [
  { id: "s1", title: "One" },
  { id: "s2", title: "Two" },
  { id: "s3", title: "Three" },
];

function storage(ids = []) {
  const map = new Map();
  if (ids.length) map.set("perch-crust:tabs:open", JSON.stringify(ids));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

function harness({ activeId = "s1", ids = ["s1", "s2", "s3"] } = {}) {
  let active = activeId;
  let turn = "idle";
  const listeners = new Set();
  const emit = (keys) => {
    for (const fn of Array.from(listeners)) fn(keys);
  };
  const state = {
    get(key) {
      if (key === "sessions") return SESSIONS;
      if (key === "activeId") return active;
      if (key === "turn") return turn;
      return undefined;
    },
    patch(values) {
      if ("activeId" in values) active = values.activeId;
      if ("turn" in values) turn = values.turn;
      emit(Object.keys(values));
    },
  };
  const ctx = {
    state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const commands = [];
  const routed = [];
  const ctxWithCommand = {
    ...ctx,
    command: (name, payload) => {
      routed.push([name, payload]);
      return router(name, payload);
    },
  };
  const openSession = async (id) => {
    commands.push(["open", id]);
    active = id;
    emit(["activeId"]);
  };
  let stopped = 0;
  const host = make("div");
  const tabs = mount(host, ctx, {
    openSession,
    stopPoll: () => (stopped += 1),
    storage: storage(ids),
  });
  let router = (name, payload) => commands.push([name, payload]);
  router = wrapTabsRouter(router, tabs);
  const keyTarget = {
    addEventListener(type, fn) {
      if (type === "keydown") keyTarget.fn = fn;
    },
    removeEventListener() {},
  };
  mountKeys(keyTarget, ctxWithCommand, {});
  const fire = (key, mods = {}) =>
    keyTarget.fn({
      key,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      preventDefault() {},
      ...mods,
    });
  return { host, tabs, commands, routed, fire, ctx, get active() { return active; }, get stopped() { return stopped; } };
}

const meta = { metaKey: true };

test("opening the same session twice leaves one tab in the strip", () => {
  const h = harness({ ids: [] });
  h.tabs.add("s1");
  h.tabs.add("s1");
  h.tabs.add("s1");
  expect(all(h.host, "tab")).toHaveLength(1);
  expect(textOf(all(h.host, "tab-label")[0])).toBe("One");
});

test("closing the active tab activates its right neighbour, else its left", async () => {
  const h = harness();
  await h.tabs.close("s1");
  expect(h.commands.at(-1)).toEqual(["open", "s2"]);
  expect(h.active).toBe("s2");
  const left = harness({ activeId: "s3" });
  await left.tabs.close("s3");
  expect(left.commands.at(-1)).toEqual(["open", "s2"]);
});

test("mod+w closes the tab but never deletes the session", () => {
  const h = harness();
  h.fire("w", meta);
  expect(h.routed.some(([name]) => name === "session.delete")).toBe(false);
  expect(h.routed.some(([name]) => name === "tab.close")).toBe(true);
  expect(h.ctx.state.get("sessions")).toHaveLength(3);
  expect(h.commands.at(-1)).toEqual(["open", "s2"]);
});

test("mod+shift+t reopens the most recently closed tab", () => {
  const h = harness();
  h.fire("w", meta); // close s1
  const before = h.commands.length;
  h.fire("t", { ...meta, shiftKey: true });
  expect(h.commands.length).toBeGreaterThan(before);
  expect(h.commands.at(-1)).toEqual(["open", "s1"]);
});

test("mod+2 activates the second tab", () => {
  const h = harness();
  h.fire("2", meta);
  expect(h.commands.at(-1)).toEqual(["open", "s2"]);
});

test("closing the last tab empties the transcript without deleting the session", async () => {
  const h = harness({ ids: ["s1"] });
  await h.tabs.close("s1");
  expect(h.stopped).toBe(1);
  expect(h.ctx.state.get("activeId")).toBeNull();
  expect(h.ctx.state.get("sessions")).toHaveLength(3);
});

test("the strip styles the selected tab by aria-selected and truncates its label", async () => {
  const css = await Bun.file(new URL("./tabs.css", import.meta.url)).text();
  const page = await Bun.file(new URL("../index.html", import.meta.url)).text();
  expect(css).toContain('.tab[aria-selected="true"]');
  expect(css).toContain("text-overflow: ellipsis");
  expect(css).toContain("160px");
  expect(css).toContain(".tab-close");
  expect(page).toContain('id="tab-strip"');
  expect(page).toContain("/ui/tabs.css");
});
