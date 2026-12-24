// Shared harness for the picker tests: the fake DOM, the injected backend answer,
// and the inline entries the rows are built from. No app launch and no network.
import { all, make } from "./test-dom.js";
import { mount } from "./project-picker.js";

export const TITLE = "New session";
export const NOW = 1_700_000_000_000;
export const settle = () => new Promise((resolve) => setImmediate(resolve));

let savedDocument;
export function installDom() {
  savedDocument = globalThis.document;
  globalThis.document = { createElement: make };
}
export function restoreDom() {
  globalThis.document = savedDocument;
}

export function harness(entries = [], picked = null, reason = "", pickFn = null) {
  const commands = [];
  const invokes = [];
  const settings = {};
  const ctx = {
    state: { get: (key) => (key === "settings" ? settings : undefined) },
    invoke: async (name, args) => {
      invokes.push([name, args]);
      if (name === "worktree.recent") return { ok: true, entries };
      if (name === "worktree.pick") return pickFn ? pickFn() : { path: picked, reason };
      return undefined;
    },
    command: (name, payload) => commands.push([name, payload]),
  };
  const host = make("div");
  const picker = mount(host, ctx, { now: () => NOW });
  const dialog = picker.dialog;
  return { host, picker, dialog, commands, invokes, settings };
}

export const entries = () => [
  { worktree: "/a/one", title: "One", at: NOW - 120_000 },
  { worktree: "/a/one", title: "duplicate", at: NOW },
  { worktree: "/b/two", title: "Two", at: NOW - 7 * 24 * 3_600_000 },
];
export const folderOf = (dialog) => all(dialog, "project-folder")[0];
