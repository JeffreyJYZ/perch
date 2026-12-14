// Next-project cycle: pure selection, one open path, one palette row. No app launch.
import { expect, test } from "bun:test";
import { distinctWorktrees, nextProjectId, nextProject } from "./cycle.js";
import { ACTIONS } from "./palette.js";
import { DEFAULT_CHORDS, resolve } from "./keymap.js";

const sessions = [
  { id: "a1", worktree: "/alpha" },
  { id: "b1", worktree: "/beta" },
  { id: "a2", worktree: "/alpha" },
  { id: "g1", worktree: "/gamma" },
];
const press = (key, mods = {}) => ({
  key,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ctrlKey: false,
  ...mods,
});
const seat = (list, activeId) => ({ state: { get: (key) => (key === "sessions" ? list : activeId) } });

test("distinct worktrees keep rail order and drop repeats", () => {
  expect(distinctWorktrees(sessions)).toEqual(["/alpha", "/beta", "/gamma"]);
  expect(distinctWorktrees([{ id: "x" }, { id: "y", worktree: "" }])).toEqual([]);
});

test("cycle opens the newest session of the next worktree and wraps", () => {
  expect(nextProjectId(sessions, "a1")).toBe("b1");
  expect(nextProjectId(sessions, "b1")).toBe("g1");
  expect(nextProjectId(sessions, "g1")).toBe("a1"); // alpha's newest is a1, not a2
  expect(nextProjectId(sessions, null)).toBe("a1"); // from home, enter the first worktree
});

test("previous walks backwards through the project order", () => {
  expect(nextProjectId(sessions, "a1", -1)).toBe("g1");
  expect(nextProjectId(sessions, "b1", -1)).toBe("a1");
  expect(nextProjectId(sessions, "g1", -1)).toBe("b1");
  expect(nextProjectId(sessions, null, -1)).toBe("g1"); // from home, enter the last worktree
});

test("one worktree answers nothing at all", () => {
  const one = [
    { id: "a", worktree: "/alpha" },
    { id: "b", worktree: "/alpha" },
  ];
  expect(nextProjectId(one, "a")).toBeUndefined();
  const calls = [];
  const ctx = { ...seat(one, "a"), command: (name, payload) => calls.push([name, payload]) };
  expect(nextProject(ctx)).toBeNull();
  expect(calls).toEqual([]);
});

test("the shared action issues session.select, never a second opener", () => {
  const calls = [];
  const ctx = { ...seat(sessions, "a1"), command: (name, payload) => calls.push([name, payload]) };
  expect(nextProject(ctx)).toBe("b1");
  expect(calls).toEqual([["session.select", { id: "b1" }]]);
});

test("the palette row carries that same function", () => {
  const row = ACTIONS.find((entry) => entry.label === "Next project");
  expect(row).toBeDefined();
  expect(row.action).toBe(nextProject);
});

test("the chord yields to nextUnread and can be reclaimed by a rebind", () => {
  expect(DEFAULT_CHORDS.nextUnread).toBe("mod+shift+]");
  expect(DEFAULT_CHORDS.nextProject).toBe("");
  expect(resolve(press("]", { metaKey: true, shiftKey: true }))).toBe("nextUnread");
  const saved = { nextUnread: "", nextProject: "mod+shift+]" };
  expect(resolve(press("]", { metaKey: true, shiftKey: true }), saved)).toBe("nextProject");
});
