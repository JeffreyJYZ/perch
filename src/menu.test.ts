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

test("menu tree has the eight top-level bars and the expected leaf labels", () => {
  const tree = buildMenu(spies().table);
  expect(tree.map((item) => item.label)).toEqual([
    "App",
    "File",
    "Edit",
    "View",
    "Go",
    "Session",
    "Window",
    "Help",
  ]);
  expect(leaves(tree).map((item) => item.label)).toEqual([
    "About perch",
    "Reload configuration",
    "Open logs folder",
    "Quit perch",
    "New Session",
    "Open Session…",
    "Close Tab",
    "Close Window",
    "Undo",
    "Redo",
    "Settings…",
    "Search",
    "Zoom In",
    "Zoom Out",
    "Actual Size",
    "Toggle Fullscreen",
    "Review pane",
    "Browser",
    "Back",
    "Forward",
    "Next Session",
    "Previous Session",
    "Next Unread",
    "Previous Unread",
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

test("the File bar holds its four rows in order, with the two accelerators", () => {
  const file = buildMenu(spies().table).find((item) => item.id === "file");
  expect(file?.submenu?.map((item) => [item.label, item.accelerator])).toEqual([
    ["New Session", "Cmd+N"],
    ["Open Session…", undefined],
    ["Close Tab", "Cmd+W"],
    ["Close Window", undefined],
  ]);
  // New Session is a native action; the other three park a payload the page already answers.
  expect(file?.submenu?.map((item) => item.id)).toEqual([
    "session.new",
    "session.open",
    "tab.close",
    "file.closeWindow",
  ]);
});

test("the Go bar holds six rows in order, none with an accelerator of its own", () => {
  const go = buildMenu(spies().table).find((item) => item.id === "go");
  expect(go?.submenu?.map((item) => [item.label, item.id, item.accelerator])).toEqual([
    ["Back", "session.back", undefined],
    ["Forward", "session.forward", undefined],
    ["Next Session", "session.next", undefined],
    ["Previous Session", "session.previous", undefined],
    ["Next Unread", "session.nextUnread", undefined],
    ["Previous Unread", "session.previousUnread", undefined],
  ]);
});

test("the Session menu no longer carries New Session — it has one home, in File", () => {
  const session = buildMenu(spies().table).find((item) => item.id === "session");
  expect(session?.submenu?.map((item) => item.label)).toEqual(["Compact Session", "Undo Turn"]);
  expect(leaves(buildMenu(spies().table)).filter((item) => item.label === "New Session")).toHaveLength(1);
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
  // Tree order changed when New Session moved to File; every named action still fires once.
  expect([...calls].sort()).toEqual([...ACTION_NAMES].sort());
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
