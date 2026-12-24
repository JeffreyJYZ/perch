/** Menu action wiring: parked page actions, native commands and one selection sink. */
import { expect, mock, test } from "bun:test";
import type { App } from "crust";
import type { MenuAdapter } from "crust/plugin";
import {
  ACTION_NAMES,
  buildMenu,
  installMenu,
  leaves,
  menuActions,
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
    if (!item.action) continue; // Help, File, Go and Edit rows park a page action instead
    await item.onClick?.();
  }
  // Tree order changed when New Session moved to File; every named action still fires once.
  expect([...calls].sort()).toEqual([...ACTION_NAMES].sort());
});

test("no leaf is left with neither an onClick nor a platform role", () => {
  const { table } = spies();
  for (const item of leaves(buildMenu(table))) {
    expect(item.onClick).toBeTypeOf("function");
  }
});

test("the zoom rows park page actions; app.quit still invokes the backend", async () => {
  const invoke = mock(
    async (_name: string, _args?: Record<string, unknown>) => true,
  );
  const parked: string[] = [];
  const actions = menuActions(
    { invoke } as unknown as App,
    (action) => void parked.push(action),
  );
  await actions["view.zoomIn"]();
  await actions["view.zoomOut"]();
  await actions["view.zoomReset"]();
  await actions["app.quit"]();
  expect(parked).toEqual(["view.zoomIn", "view.zoomOut", "view.zoomReset"]);
  expect(invoke.mock.calls.map((call) => call[0])).toEqual(["quit"]);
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
