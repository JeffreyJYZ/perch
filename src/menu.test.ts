/** The tree is data: a test can prove every row's target without a menu bar. */
import { expect, mock, test } from "bun:test";
import type { App } from "crust";
import type { MenuAdapter } from "crust/plugin";
import {
  ACTION_NAMES,
  buildMenu,
  installMenu,
  leaves,
  menuActions,
  toSpec,
  type MenuActionName,
  type MenuActions,
} from "./menu.ts";

function spies() {
  const calls: MenuActionName[] = [];
  const table = {} as MenuActions;
  for (const name of ACTION_NAMES)
    table[name] = mock(() => void calls.push(name));
  return { calls, table };
}

test("menu tree has the four top-level bars and the expected leaf labels", () => {
  const tree = buildMenu(spies().table);
  expect(tree.map((item) => item.label)).toEqual([
    "App",
    "Edit",
    "View",
    "Session",
  ]);
  expect(leaves(tree).map((item) => item.label)).toEqual([
    "Quit perch",
    "Undo",
    "Zoom In",
    "Zoom Out",
    "Actual Size",
    "New Session",
    "Compact Session",
    "Undo Turn",
  ]);
});

test("every leaf's onClick fires the action it names", async () => {
  const { calls, table } = spies();
  for (const item of leaves(buildMenu(table))) {
    expect(item.action).toBeDefined();
    await item.onClick?.();
  }
  expect(calls).toEqual([...ACTION_NAMES]);
});

test("no leaf is left with neither an action nor a platform role", () => {
  const { table } = spies();
  for (const item of leaves(buildMenu(table))) {
    expect(item.action).toBeDefined();
    expect(item.onClick).toBeTypeOf("function");
  }
});

test("toSpec drops handlers so the tree is data the bridge can carry", () => {
  const { table } = spies();
  const spec = toSpec(buildMenu(table));
  expect(JSON.stringify(spec)).not.toContain("onClick");
  expect(spec[0]?.submenu).toBeInstanceOf(Array);
});

test("menu actions reach the page's commands through app.invoke", async () => {
  const invoke = mock(
    async (_name: string, _args?: Record<string, unknown>) => true,
  );
  const actions = menuActions({ invoke } as unknown as App);
  await actions["view.zoomIn"]();
  await actions["view.zoomReset"]();
  await actions["app.quit"]();
  expect(invoke.mock.calls.map((call) => call[0])).toEqual([
    "zoom",
    "zoom",
    "quit",
  ]);
});

test("a native selection dispatches through the same onClick the tree declares", async () => {
  const { calls, table } = spies();
  let select: ((id: string) => void) | undefined;
  let installed: Record<string, unknown> | undefined;
  const adapter: MenuAdapter = {
    setAppMenu(items) {
      installed = items as unknown as Record<string, unknown>;
    },
    showContext() {},
    reset() {},
    onSelect(handler) {
      select = handler;
      return () => {
        select = undefined;
      };
    },
  };
  const disarm = installMenu({ adapter, actions: table });
  expect(installed).toBeDefined();
  select?.("session.compact");
  await Bun.sleep(0);
  expect(calls).toEqual(["session.compact"]);
  disarm();
  expect(select).toBeUndefined();
});
