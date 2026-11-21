import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { mountWorktrees } from "./settings-worktrees.js";

const DIRTY = "worktree.remove: worktree has uncommitted changes";
const USED = "worktree.remove: sessions still use this worktree";

function harness({ refusal = "", starred = "/repo/clean" } = {}) {
  const savedDocument = globalThis.document;
  globalThis.document = { createElement: make, activeElement: null };
  const sessions = [{ id: "s1", worktree: "/repo/main" }];
  const settings = { defaultWorktree: starred };
  const state = {
    get: (key) => (key === "sessions" ? sessions : key === "settings" ? settings : undefined),
    sessions,
  };
  const removes = [];
  const ctx = {
    state,
    invoke: async (name, args) => {
      removes.push([name, args]);
      if (refusal) throw new Error(refusal);
      return { ok: true };
    },
    command: () => Promise.resolve(),
  };
  const w = mountWorktrees(ctx);
  const rows = () => w.element.children.find((n) => n.className === "worktree-list").children;
  const byAria = (label) => {
    const walk = (node) => {
      if (node.getAttribute?.("aria-label") === label) return node;
      for (const kid of node.children ?? []) {
        const hit = walk(kid);
        if (hit) return hit;
      }
      return null;
    };
    return walk(w.element);
  };
  const note = () => w.element.children.find((n) => n.className.includes("control-note")).textContent;
  return {
    w, removes, rows, byAria, note,
    render: () => w.render(),
    restore: () => { globalThis.document = savedDocument; },
  };
}

test("the first press alone spawns nothing and arms the confirm label", () => {
  const h = harness();
  try {
    h.render();
    h.byAria("Remove /repo/clean").fire("click");
    expect(h.removes).toHaveLength(0);
    expect(h.byAria("Confirm: Remove worktree (/repo/clean)").textContent).toBe("Confirm: Remove worktree");
  } finally {
    h.restore();
  }
});

test("the second press removes the worktree and the row disappears", async () => {
  const h = harness();
  try {
    h.render();
    h.byAria("Remove /repo/clean").fire("click");
    h.byAria("Confirm: Remove worktree (/repo/clean)").fire("click");
    await Bun.sleep(0);
    expect(h.removes).toEqual([["worktree.remove", { id: "/repo/clean" }]]);
    expect(h.rows().map(textOf).join(" ")).toContain("/repo/main");
    expect(h.rows().map(textOf).join(" ")).not.toContain("/repo/clean");
  } finally {
    h.restore();
  }
});

test("a row whose worktree has sessions is disabled with the reason", () => {
  const h = harness();
  try {
    h.render();
    const btn = h.byAria("Remove /repo/main");
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute("title")).toBe(USED);
  } finally {
    h.restore();
  }
});

test("a refusal draws one line in the section", async () => {
  const h = harness({ refusal: DIRTY });
  try {
    h.render();
    const btn = h.byAria("Remove /repo/clean");
    btn.fire("click");
    h.byAria("Confirm: Remove worktree (/repo/clean)").fire("click");
    await Bun.sleep(0);
    expect(h.note()).toBe(DIRTY);
  } finally {
    h.restore();
  }
});
