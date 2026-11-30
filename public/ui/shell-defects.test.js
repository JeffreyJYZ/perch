// Shell defects read off the committed frames, checked against HEAD source.
// No launch, no capture: CSS rules and fake-DOM state are the evidence here.
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { branchValue, NO_BRANCH } from "./header-facts.js";
import { STEPS } from "./home-empty.js";
import { EMPTY_LINE, NO_SESSION_LINE } from "./review-pane-core.js";
import { mount as mountSidebar } from "./sidebar.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CHROME = read("./chrome.css");
const RAIL = read("./chrome-rail.css");
const LAYOUT = read("./chrome-layout.css");
const DOCK = read("./review-dock.css");

function rule(text, selector) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({
      selector: m[1].trim().replace(/\s+/g, " "),
      body: m[2].trim(),
    }))
    .find((item) => item.selector === selector);
  expect(hit, `missing rule ${selector}`).toBeDefined();
  return hit.body;
}

test("every sidebar child resolves the same 12px gutter token", () => {
  for (const selector of [
    ".app .sidebar-head",
    ".app .sidebar-tools",
    ".app .session-filter",
    ".app .session-view",
    ".app .session-list",
    ".app .sidebar-foot",
  ]) {
    const body = CHROME.includes(selector)
      ? rule(CHROME, selector)
      : rule(RAIL, selector);
    expect(body, selector).toMatch(/padding:[^;]*var\(--p-space-3\)/);
  }
  expect(rule(RAIL, ".app .session-list")).not.toContain("var(--p-space-2)");
});

test("an empty sidebar renders exactly one New session control", () => {
  const saved = globalThis.document;
  globalThis.document = { createElement: make, getElementById: () => null };
  const state = {
    sessions: [],
    activeId: null,
    settings: { sessionView: "all" },
    get(key) {
      return this[key];
    },
    set() {},
  };
  const ctx = {
    state,
    subscribe() {
      return () => {};
    },
    command: async () => {},
  };
  const root = make("div");
  const ui = mountSidebar(root, ctx);
  try {
    const buttons = [];
    (function walk(node) {
      if (node.tagName === "button" && textOf(node) === "New session")
        buttons.push(node);
      for (const kid of node.children || []) walk(kid);
    })(root);
    expect(buttons).toHaveLength(1);
    expect(all(root, "session-empty-action")).toHaveLength(0);
  } finally {
    ui.stop();
    globalThis.document = saved;
  }
});

test("review empty copy sits under the head and keeps the pane frame", () => {
  const empty = rule(
    DOCK,
    ".rp-list:has(.rp-nosession), .rp-list:has(.rp-empty)",
  );
  expect(empty).toContain("justify-content: flex-start");
  expect(DOCK).not.toContain("justify-content: center");
  expect(rule(DOCK, ".review-pane")).toContain("align-self: stretch");
});

test("review empty copy does not restate the compose instruction", () => {
  const compose = STEPS.find(([number]) => number === "03")[2];
  expect(compose).toBe("Type below and press Enter");
  for (const copy of [EMPTY_LINE, NO_SESSION_LINE]) {
    expect(copy).not.toContain(compose);
    expect(copy.toLowerCase()).not.toContain("type below");
    expect(copy.toLowerCase()).not.toContain("press enter");
  }
});

test("the active tab carries the sidebar accent bar and weight", () => {
  const active = rule(LAYOUT, '.app .tab-strip .tab[aria-selected="true"]');
  expect(active).toContain("font-weight: var(--p-weight-medium)");
  const marker = rule(
    LAYOUT,
    '.app .tab-strip .tab[aria-selected="true"]::after',
  );
  expect(marker).not.toContain("display: none");
  expect(marker).toContain("inline-size: var(--p-marker-width)");
  expect(marker).toContain("background: var(--p-accent)");
});

test("a missing branch emits the one dash sentinel, never a placeholder", () => {
  expect(NO_BRANCH).toBe("—");
  expect(branchValue({ state: { get: () => undefined } })).toBe(NO_BRANCH);
  const shipped = readdirSync(new URL("./", import.meta.url)).filter(
    (file) => file.endsWith(".js") && !file.includes(".test."),
  );
  for (const file of shipped)
    expect(read(file), file).not.toContain("(no branch)");
});
