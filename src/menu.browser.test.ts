/** The View bar's Browser row: a page action, never a backend command. */
import { expect, mock, test } from "bun:test";
import { ACTION_NAMES, buildMenu, type MenuActions } from "./menu.ts";
import { clear, take } from "./ui-state.ts";

function spies(): MenuActions {
  const table = {} as MenuActions;
  for (const name of ACTION_NAMES) table[name] = mock(() => {});
  return table;
}

test("the View bar's Browser row parks browser.toggle for the page", () => {
  clear();
  const view = buildMenu(spies()).find((item) => item.id === "view");
  expect(view?.submenu?.at(-1)).toMatchObject({ label: "Browser", id: "browser.toggle" });
  // The row only parks the action; the page's tick hands it to the commander.
  void view?.submenu?.at(-1)?.onClick?.();
  expect(take().map((item) => item.action)).toEqual(["browser.toggle"]);
});
