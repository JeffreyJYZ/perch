/** View menu: the reordered rows, one parked action each, no dead devtools row. */
import { expect, mock, test } from "bun:test";
import { ACTION_NAMES, buildMenu, leaves, type MenuActions } from "./menu.ts";
import { clear, take } from "./ui-state.ts";

function actions(): MenuActions {
  const table = {} as MenuActions;
  for (const name of ACTION_NAMES) table[name] = mock(() => true);
  return table;
}

const viewTree = () => buildMenu(actions()).filter((item) => item.id === "view");
const viewRows = () => viewTree()[0]?.submenu ?? [];

test("the View leaf list is Settings, Search, Sidebar, Terminal, zoom rows, Fullscreen, Reload, then the page surfaces", () => {
  const rows = viewRows();
  expect(rows.map((item) => [item.label, item.separator === true])).toEqual([
    ["Settings…", false],
    ["Search", false],
    ["Toggle Sidebar", false],
    ["Terminal", false],
    ["", true],
    ["Zoom In", false],
    ["Zoom Out", false],
    ["Actual Size", false],
    ["Toggle Fullscreen", false],
    ["Reload Configuration", false],
    ["Review pane", false],
    ["Browser", false],
  ]);
  // The exact View leaf list: a separator is spec data, so leaves() skips it.
  expect(leaves(viewTree()).map((item) => item.label)).toEqual([
    "Settings…",
    "Search",
    "Toggle Sidebar",
    "Terminal",
    "Zoom In",
    "Zoom Out",
    "Actual Size",
    "Toggle Fullscreen",
    "Reload Configuration",
    "Review pane",
    "Browser",
  ]);
});

test("Sidebar, Terminal and Reload each park the action their chord or palette already uses", async () => {
  clear();
  const rows = viewRows();
  for (const label of ["Toggle Sidebar", "Terminal", "Reload Configuration"])
    void rows.find((item) => item.label === label)?.onClick?.();
  expect(take().map((item) => item.action)).toEqual([
    "sidebar.toggle",
    "terminal.toggle",
    "config.reload",
  ]);
  clear();
});

test("no View row names devtools — crust exposes no devtools call", () => {
  const rows = viewRows();
  expect(rows.some((item) => /devtools/i.test(`${item.label} ${item.id}`))).toBe(false);
});

test("every View row keeps a distinct native selection id", () => {
  const ids = viewRows().map((item) => item.id);
  expect(new Set(ids).size).toBe(ids.length);
});
