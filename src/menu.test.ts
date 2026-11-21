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
    "Window",
    "Help",
  ]);
  expect(leaves(tree).map((item) => item.label)).toEqual([
    "Quit perch",
    "Undo",
    "Redo",
    "Settings…",
    "Search",
    "Zoom In",
    "Zoom Out",
    "Actual Size",
    "Toggle Fullscreen",
    "New Session",
    "Compact Session",
    "Undo Turn",
    "Minimize",
    "Zoom",
    "Close Window",
    "Keyboard Shortcuts",
    "About perch",
    "Documentation",
    "Open logs folder",
  ]);
});

test("the Redo row exists only once redo is a page command", () => {
  const { table } = spies();
  expect(leaves(buildMenu(table, [])).map((item) => item.label)).not.toContain("Redo");
  expect(leaves(buildMenu(table, ["redo"])).map((item) => item.label)).toContain("Redo");
});

test("Settings and Search park actions for the tick, not a backend command", async () => {
  const invoke = mock(async () => true);
  const parked: { action: string; args?: Record<string, unknown> }[] = [];
  const actions = menuActions(
    { invoke } as unknown as App,
    (action, args) => void parked.push({ action, args }),
  );
  await actions["view.settings"]();
  await actions["view.search"]();
  expect(parked.map((item) => item.action)).toEqual(["settings.open", "search.open"]);
  expect(invoke).not.toHaveBeenCalled();
});

test("the Redo row invokes redo with a session id", async () => {
  const invoke = mock(async (_name: string, _args?: Record<string, unknown>) => true);
  const actions = menuActions({ invoke } as unknown as App);
  await actions["edit.redo"]();
  expect(invoke.mock.calls[0]?.[0]).toBe("redo");
  expect(typeof (invoke.mock.calls[0]?.[1] as { id?: unknown })?.id).toBe("string");
});

test("every named leaf's onClick fires the action it names", async () => {
  const { calls, table } = spies();
  for (const item of leaves(buildMenu(table))) {
    if (!item.action) continue; // Help rows park a page action instead
    await item.onClick?.();
  }
  expect(calls).toEqual([...ACTION_NAMES]);
});

test("no leaf is left with neither an onClick nor a platform role", () => {
  const { table } = spies();
  for (const item of leaves(buildMenu(table))) {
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
