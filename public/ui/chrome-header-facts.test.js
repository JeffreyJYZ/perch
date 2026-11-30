// Wave 93v — one fact per header field, one branch source, no model no send.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import {
  NO_BRANCH,
  NO_MODEL,
  branchValue,
  drawMeta,
  modelValue,
  projectLabel,
} from "./header-facts.js";
import { inspectorData } from "./panes-mount.js";
import { mountBranch } from "./session-branch.js";
import { mount as mountComposer } from "./composer.js";

const LAYOUT = readFileSync(
  new URL("./chrome-layout.css", import.meta.url),
  "utf8",
);
const BRANCH_SRC = readFileSync(
  new URL("./session-branch.js", import.meta.url),
  "utf8",
);

function rule(text, selector) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map((m) => ({
      selector: m[1].trim().replace(/\s+/g, " "),
      body: m[2].trim(),
    }))
    .find((b) => b.selector === selector);
  expect(hit, `missing rule ${selector}`).toBeDefined();
  return hit.body;
}

test("project label is the worktree project, never the seed fixture id", () => {
  const meta = { worktree: "/work/perch-crust", model: "seed/transcript" };
  const label = projectLabel(meta);
  expect(label).toBe("perch-crust");
  expect(label).not.toContain("seed/transcript");
  expect(label).not.toBe("seed/transcript");
  const savedDoc = globalThis.document;
  globalThis.document = {
    ...make("doc"),
    createElement: make,
    createTextNode: (t) => ({ textContent: t }),
  };
  try {
    const node = make("p");
    drawMeta(node, meta);
    expect(node.textContent).toBe(label);
    expect(node.children[0].className).toBe("meta-project");
    expect(node.children[1].className).toBe("meta-separator");
    expect(node.children[2].className).toBe("meta-path");
  } finally {
    globalThis.document = savedDoc;
  }
});

test("branch chip and inspector read the one shared value", async () => {
  const savedDoc = globalThis.document;
  globalThis.document = { createElement: make, activeElement: null };
  const shared = new Map([["activeId", "s1"]]);
  const ctx = {
    invoke: async () => ({ branch: "feat/crust-rewrite", branches: [] }),
    state: {
      get: (key) => shared.get(key),
      set: (key, value) => shared.set(key, value),
    },
    subscribe() {},
  };
  try {
    const row = make("div");
    const menu = mountBranch(row, ctx, make("p"), [], () => "s1");
    await Bun.sleep(0);
    const chip = find(row, "session-branch");
    expect(chip.textContent).toBe("feat/crust-rewrite");
    expect(chip.title).toContain("feat/crust-rewrite");
    expect(branchValue(ctx)).toBe("feat/crust-rewrite");
    expect(inspectorData(ctx).branch.name).toBe(chip.textContent);
    menu.close();
  } finally {
    globalThis.document = savedDoc;
  }
  expect(BRANCH_SRC).toContain('ctx.state?.set?.("branch", current)');
  expect(branchValue({ state: { get: () => undefined } })).toBe(NO_BRANCH);
});

test("Send disabled with a one-line reason when no model is configured", () => {
  const savedDoc = globalThis.document;
  globalThis.document = { createElement: make, activeElement: null };
  const ctx = {
    state: {
      activeId: "s1",
      get(key) {
        return { activeId: "s1", settings: {}, models: [] }[key];
      },
    },
    subscribe() {},
    command() {},
  };
  try {
    const root = make("div");
    mountComposer(root, ctx);
    expect(modelValue(ctx)).toBe("");
    expect(find(root, "composer-send").disabled).toBe(true);
    expect(textOf(find(root, "composer-reason"))).toBe(NO_MODEL);
    expect(find(root, "composer-input").disabled).toBe(true);
  } finally {
    globalThis.document = savedDoc;
  }
});

test("the active tab carries the sidebar accent marker", () => {
  expect(rule(LAYOUT, ".app .main-head h1")).toContain("border-left: 0");
  expect(rule(LAYOUT, '.app .tab-strip .tab[aria-selected="true"]')).toContain(
    "font-weight: var(--p-weight-medium)",
  );
  const marker = rule(
    LAYOUT,
    '.app .tab-strip .tab[aria-selected="true"]::after',
  );
  expect(marker).not.toContain("display: none");
  expect(marker).toContain("inline-size: var(--p-marker-width)");
  expect(marker).toContain("background: var(--p-accent)");
});
