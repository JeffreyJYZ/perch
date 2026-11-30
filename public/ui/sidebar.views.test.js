// The three-way session view. Fake DOM and fake bridge; no network, no real app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { all, find, has, make, textOf } from "./test-dom.js";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const recent = now - 1000;
const older = now - 8 * DAY;

const sessions = [
  {
    id: "read",
    title: "Recent read",
    worktree: "/repo/main",
    updatedAt: recent,
  },
  { id: "old", title: "Older unread", worktree: "/repo/dev", updatedAt: older },
  {
    id: "also",
    title: "Recent unread",
    worktree: "/repo/release",
    updatedAt: recent - 1000,
  },
];

async function harness(initial = "all", unread = {}) {
  const previous = globalThis.document;
  globalThis.document = { createElement: (tag) => make(tag) };
  const subs = new Set();
  const emit = (keys) => {
    for (const fn of Array.from(subs)) fn(keys);
  };
  const state = {
    sessions: sessions.slice(),
    activeId: null,
    settings: { sessionView: initial },
    get(key) {
      return this[key];
    },
    set(key, value) {
      this[key] = value;
      emit([key]);
    },
  };
  const calls = [];
  const ctx = {
    state,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    invoke: async (name) => (name === "unread.list" ? { ...unread } : true),
    command: async (name, args) => {
      calls.push([name, args]);
    },
  };
  const root = make("div");
  const ui = mount(root, ctx);
  await ui.refresh(); // settle the mount's own background refresh before a test runs
  const filter = find(root, "session-filter");
  const inputs = all(root, "session-view-input");
  const pick = (value) => {
    const input = inputs.find((i) => i.value === value);
    input.checked = true;
    input.fire("change");
  };
  const titles = () => all(root, "session-title").map(textOf);
  const type = (text) => {
    filter.value = text;
    filter.fire("input");
  };
  return {
    root,
    state,
    calls,
    ui,
    inputs,
    pick,
    titles,
    type,
    empty: () => find(root, "session-empty"),
    restore: () => {
      globalThis.document = previous;
    },
  };
}

test("All is the default and the three segments are labelled native radios", async () => {
  const h = await harness();
  try {
    await h.ui.refresh();
    expect(h.inputs.map((i) => i.value)).toEqual(["all", "recent", "unread"]);
    expect(
      h.inputs.every((i) => i.type === "radio" && i.name === "sessionView"),
    ).toBe(true);
    expect(all(h.root, "session-view-segment").map(textOf)).toEqual([
      "All",
      "Recent",
      "Unread",
    ]);
    expect(h.inputs[0].checked).toBe(true);
    expect(h.titles()).toHaveLength(3);
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("Recent hides an older session and keeps the two active in the last 7 days", async () => {
  const h = await harness("recent");
  try {
    await h.ui.refresh();
    expect(h.titles().sort()).toEqual(["Recent read", "Recent unread"]);
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("unread hides the read session while the older unread one stays", async () => {
  const h = await harness("unread", { read: 0, old: 2, also: 1 });
  try {
    await h.ui.refresh();
    // The recent-but-read session is gone; the older unread session survives.
    expect(h.titles().sort()).toEqual(["Older unread", "Recent unread"]);
    expect(h.titles()).not.toContain("Recent read");
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("a read session with a zero count stays hidden under Unread", async () => {
  const h = await harness("unread", { read: 0, old: 2 });
  try {
    await h.ui.refresh();
    expect(h.titles()).toEqual(["Older unread"]);
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("a filter composes with the view instead of replacing it", async () => {
  // "Recent read" matches the query but is not unread, so it must stay hidden.
  const h = await harness("unread", { old: 2, also: 3 });
  try {
    await h.ui.refresh();
    h.type("old");
    expect(h.titles()).toEqual(["Older unread"]);
    h.type("also");
    expect(h.titles()).toEqual(["Recent unread"]);
    h.type("Recent read"); // "unread" contains "read", so use the full hidden title
    expect(textOf(h.empty())).toBe('No session matches "Recent read".');
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("each view has its own empty sentence", async () => {
  const h = await harness();
  try {
    h.state.sessions = [];
    h.pick("recent");
    expect(textOf(find(h.empty(), "session-empty-copy"))).toBe(
      "No sessions in the last 7 days. Start a session to see it here.",
    );
    expect(find(h.empty(), "session-empty-action")).toBe(null);
    h.pick("unread");
    expect(textOf(find(h.empty(), "session-empty-copy"))).toBe(
      "No unread sessions. Open a session to catch up.",
    );
  } finally {
    h.ui.stop();
    h.restore();
  }
});

test("choosing a view saves sessionView and a settings change re-reads it", async () => {
  const h = await harness();
  try {
    await h.ui.refresh();
    h.pick("unread");
    expect(h.calls).toContainEqual([
      "settings.save",
      { sessionView: "unread" },
    ]);
    expect(h.inputs.find((i) => i.value === "unread").checked).toBe(true);
    expect(has(all(h.root, "session-view-segment")[2], "is-selected")).toBe(
      true,
    );
    h.state.set("settings", { sessionView: "recent" });
    expect(h.inputs.find((i) => i.value === "recent").checked).toBe(true);
    expect(h.titles().sort()).toEqual(["Recent read", "Recent unread"]);
  } finally {
    h.ui.stop();
    h.restore();
  }
});
