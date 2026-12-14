/** The tree is data: a test can prove every row's target without a menu bar. */
import { expect, mock, test } from "bun:test";
import {
  ACTION_NAMES,
  buildMenu,
  leaves,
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
    "Cut",
    "Copy",
    "Delete",
    "Select All",
    "Undo",
    "Redo",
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
    "Back",
    "Forward",
    "Next Session",
    "Previous Session",
    "Next Unread",
    "Previous Unread",
    "Next Project",
    "Previous Project",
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

test("the Go bar holds eight rows in order, none with an accelerator of its own", () => {
  const go = buildMenu(spies().table).find((item) => item.id === "go");
  expect(go?.submenu?.map((item) => [item.label, item.id, item.accelerator])).toEqual([
    ["Back", "session.back", undefined],
    ["Forward", "session.forward", undefined],
    ["Next Session", "session.next", undefined],
    ["Previous Session", "session.previous", undefined],
    ["Next Unread", "session.nextUnread", undefined],
    ["Previous Unread", "session.previousUnread", undefined],
    ["Next Project", "session.nextProject", undefined],
    ["Previous Project", "session.previousProject", undefined],
  ]);
});

test("the Session menu no longer carries New Session, it has one home, in File", () => {
  const session = buildMenu(spies().table).find((item) => item.id === "session");
  expect(session?.submenu?.map((item) => item.label)).toEqual(["Compact Session", "Undo Turn"]);
  expect(leaves(buildMenu(spies().table)).filter((item) => item.label === "New Session")).toHaveLength(1);
});

test("the Redo row exists only once redo is a page command", () => {
  const { table } = spies();
  expect(leaves(buildMenu(table, [])).map((item) => item.label)).not.toContain("Redo");
  expect(leaves(buildMenu(table, ["redo"])).map((item) => item.label)).toContain("Redo");
});

test("toSpec drops handlers so the tree is data the bridge can carry", () => {
  const { table } = spies();
  const spec = toSpec(buildMenu(table));
  expect(JSON.stringify(spec)).not.toContain("onClick");
  expect(spec[0]?.submenu).toBeInstanceOf(Array);
});


