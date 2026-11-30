// Wave 111 review dock: grid rail, sheet fallback, designed empty state.
// Page-only assertions; live geometry is measured separately in a browser.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { createReviewPane } from "./review-pane.js";

const DOCK = readFileSync(
  new URL("./review-dock.css", import.meta.url),
  "utf8",
);
const SKIN = readFileSync(new URL("./review.css", import.meta.url), "utf8");
const rule = (selector) => {
  const at = DOCK.indexOf(`${selector} {`);
  expect(at).toBeGreaterThanOrEqual(0);
  return DOCK.slice(at, DOCK.indexOf("}", at));
};

function harness() {
  const previous = globalThis.document;
  const head = make("head");
  const body = make("body");
  const transcript = make("div");
  transcript.id = "transcript";
  transcript.className = "transcript";
  const main = make("main");
  main.append(transcript);
  body.append(main);
  const calls = [];
  const doc = {
    createElement: make,
    head,
    body,
    getElementById: (id) => (id === "transcript" ? transcript : null),
  };
  globalThis.document = doc;
  const pane = createReviewPane({
    doc,
    ctx: {
      state: { get: () => null },
      subscribe: () => () => {},
      invoke: async (name, args) => {
        calls.push({ name, args });
        return { ok: true };
      },
    },
  });
  return {
    pane,
    doc,
    calls,
    restore: () => {
      globalThis.document = previous;
    },
  };
}

test("the dock is a grid rail, never an absolutely positioned card", () => {
  expect(rule(".review-row")).toContain("display: grid");
  expect(rule(".review-row")).toContain(
    "grid-template-columns: minmax(0, 1fr) calc(var(--p-space-8) * 8)",
  );
  expect(rule(".review-pane")).toContain("position: static");
  expect(rule(".review-pane")).toContain(
    "border-inline-start: var(--p-hairline) solid var(--p-line)",
  );
  expect(rule(".review-row > .transcript")).toContain("min-inline-size: 0");
  expect(DOCK).not.toContain("position: absolute");
});

test("both scroll regions are independent and the empty body stays at the top", () => {
  expect(rule(".rp-list")).toContain("overflow-y: auto");
  expect(rule(".review-row > .transcript")).toContain("overflow-y: auto");
  expect(
    rule(".rp-list:has(.rp-nosession), .rp-list:has(.rp-empty)"),
  ).toContain("justify-content: flex-start");
  expect(DOCK).not.toContain("justify-content: center");
});

test("the rail is flush to the column edges and shares its canvas", () => {
  expect(rule(".review-row")).toContain("align-items: stretch");
  expect(rule(".review-pane")).toContain("align-self: stretch");
  expect(rule(".review-pane")).toContain("margin: 0");
  expect(rule(".review-pane")).toContain("background: var(--p-bg-canvas)");
  expect(rule(".review-pane")).toContain("border-block: 0");
  expect(rule(".review-pane")).toContain("border-inline-end: 0");
});

test("empty copy has a balanced measure and a token gap to its action", () => {
  const copy = rule(".rp-nosession,\n.rp-empty");
  expect(copy).toContain("text-wrap: balance");
  expect(copy).toContain("var(--p-type-xs-size)");
  expect(copy).toContain("var(--p-font-sans)");
  expect(rule(".rp-empty-action")).toContain(
    "margin-block-start: var(--p-space-3)",
  );
});

test("below 1024 the rail becomes a bottom sheet", () => {
  expect(DOCK).toContain("@media (max-width: 1023px)");
  const sheet = DOCK.slice(DOCK.indexOf("@media (max-width: 1023px)"));
  expect(sheet).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(sheet).toContain(
    "border-block-start: var(--p-hairline) solid var(--p-line)",
  );
  expect(sheet).toContain("border-inline-start: 0");
});

test("head is a 32px row; close is an icon with a focus-only ring", () => {
  expect(rule(".rp-head")).toContain("min-height: var(--p-row-md)");
  expect(rule(".rp-close")).toContain("border: 0");
  expect(rule(".rp-close")).toContain("background: none");
  expect(rule(".rp-close:focus-visible")).toContain(
    "outline: thick solid var(--p-accent)",
  );
});

test("the empty state has one line and one action that opens a session", async () => {
  const h = harness();
  try {
    await h.pane.open();
    const pane = find(h.doc.body, "review-pane");
    expect(textOf(find(pane, "rp-close"))).toBe("×");
    expect(all(pane, "rp-empty-action")).toHaveLength(1);
    expect(textOf(find(pane, "rp-empty-action"))).toBe("Open a session");
    find(pane, "rp-empty-action").click();
    await Bun.sleep(0);
    expect(h.calls).toEqual([{ name: "session.new", args: {} }]);
  } finally {
    h.restore();
  }
});

test("review.css imports the dock sheet once", () => {
  expect(
    SKIN.match(/@import url\("\.\/review-dock\.css"\);/g) ?? [],
  ).toHaveLength(1);
});
