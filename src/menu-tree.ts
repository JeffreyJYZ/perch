/**
 * The menu as data. crust 0.2.6's menu grammar (`node_modules/crust/src/plugins/menu-spec.ts`)
 * has labels, ids, separators and accelerators but no `role`, so native edit roles are omitted
 * rather than replaced with a handler doing something else.
 *
 * Most leaves name an app command. `menu.ts` binds those names to actions; the tree stays plain
 * data so a test proves item → action without AppKit. Help and Window rows instead park a page
 * action on the ui-state channel; the page's tick drains the mailbox.
 */
import { COMMANDS } from "./protocol.ts";
import { push } from "./ui-state.ts";

export const ACTION_NAMES = [
  "app.quit",
  "edit.undo",
  "edit.redo",
  "view.settings",
  "view.search",
  "view.zoomIn",
  "view.zoomOut",
  "view.zoomReset",
  "session.new",
  "session.compact",
  "session.undo",
] as const;

export type MenuActionName = (typeof ACTION_NAMES)[number];

export type MenuAction = () => unknown | Promise<unknown>;
export type MenuActions = Record<MenuActionName, MenuAction>;

/** `role` is deliberately absent: crust 0.2.6 has no role concept in its menu spec. */
export interface MenuItem {
  label: string;
  id: string;
  accelerator?: string;
  action?: MenuActionName;
  onClick?: MenuAction;
  submenu?: MenuItem[];
}

/** Menu rows, with the action names fixed here so the test can map them to spies. */
export function buildMenu(
  actions: MenuActions,
  commands: readonly string[] = COMMANDS,
): MenuItem[] {
  const leaf = (
    label: string,
    action: MenuActionName,
    accelerator?: string,
  ): MenuItem => ({
    label,
    id: action,
    action,
    accelerator,
    onClick: () => actions[action](),
  });
  const edit = [leaf("Undo", "edit.undo", "Cmd+Z")];
  // The row only exists once the redo command lands; COMMANDS is that single source of truth.
  if (commands.includes("redo")) edit.push(leaf("Redo", "edit.redo", "Cmd+Shift+Z"));
  // Help rows park a section-scoped settings.open on the ui-state channel. The page's tick
  // drains it; no backend command is invented for a page-surface action.
  const help = (label: string, section: string, id: string): MenuItem => ({
    label,
    id,
    onClick: () => push("settings.open", { section }),
  });
  // Documentation and logs open something outside the page, so they park their own action name
  // on the same mailbox. The page's tick routes it to the Help actions in the command router.
  const helpPage = (label: string, id: string): MenuItem => ({
    label,
    id,
    onClick: () => push(id),
  });
  // Window rows park a plugin op for the page: the label/grant travel with the document, so the
  // backend cannot call window.minimize itself. `op` is the crust method the tick resolves.
  // `fullscreen` is the one op needing a read first: the page asks isFullscreen and sets its inverse.
  const windowRow = (
    label: string,
    op: "minimize" | "maximize" | "close" | "fullscreen",
    id: string = `window.${op}`,
  ): MenuItem => ({
    label,
    id,
    onClick: () => push("window", { op }),
  });
  // File and Go rows park a page action on the same ui-state mailbox the Window bar uses.
  // The page's tick hands it to its commander; no backend command is invented for a page surface.
  const pageRow = (label: string, action: string, accelerator?: string): MenuItem => ({
    label,
    id: action,
    accelerator,
    onClick: () => push(action),
  });
  return [
    {
      label: "App",
      id: "app",
      submenu: [leaf("Quit perch", "app.quit", "Cmd+Q")],
    },
    {
      label: "File",
      id: "file",
      submenu: [
        leaf("New Session", "session.new", "Cmd+N"),
        pageRow("Open Session…", "session.open"),
        pageRow("Close Tab", "tab.close", "Cmd+W"),
        windowRow("Close Window", "close", "file.closeWindow"),
      ],
    },
    {
      label: "Edit",
      id: "edit",
      submenu: edit,
    },
    {
      label: "View",
      id: "view",
      submenu: [
        leaf("Settings…", "view.settings", "Cmd+,"),
        leaf("Search", "view.search", "Cmd+F"),
        leaf("Zoom In", "view.zoomIn", "Cmd+="),
        leaf("Zoom Out", "view.zoomOut", "Cmd+-"),
        leaf("Actual Size", "view.zoomReset", "Cmd+0"),
        windowRow("Toggle Fullscreen", "fullscreen"),
        // The review pane is a page surface: the row parks its toggle on the same mailbox,
        // and menu-nav.js hands it to the self-mounting pane.
        pageRow("Review pane", "review.toggle"),
        // The browser surface is a native sibling, so the page owns its host and bounds; the
        // row parks the action on the ui-state channel like the other page surfaces.
        pageRow("Browser", "browser.toggle"),
      ],
    },
    {
      label: "Go",
      id: "go",
      submenu: [
        // No accelerators here: the chords in keymap-catalog.js are the one keyboard route.
        // A native accelerator would shadow or duplicate a rebindable page chord.
        pageRow("Back", "session.back"),
        pageRow("Forward", "session.forward"),
        pageRow("Next Session", "session.next"),
        pageRow("Previous Session", "session.previous"),
        pageRow("Next Unread", "session.nextUnread"),
        pageRow("Previous Unread", "session.previousUnread"),
      ],
    },
    {
      label: "Session",
      id: "session",
      submenu: [
        leaf("Compact Session", "session.compact"),
        leaf("Undo Turn", "session.undo"),
      ],
    },
    {
      label: "Window",
      id: "window",
      submenu: [
        windowRow("Minimize", "minimize"),
        windowRow("Zoom", "maximize"),
        windowRow("Close Window", "close"),
      ],
    },
    {
      label: "Help",
      id: "help",
      submenu: [
        help("Keyboard Shortcuts", "keybinds", "help.shortcuts"),
        help("About perch", "about", "help.about"),
        helpPage("Documentation", "help.docs"),
        helpPage("Open logs folder", "help.logs"),
      ],
    },
  ];
}

/** Selectable rows only: containers and separators are not click targets. */
export function leaves(items: readonly MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const item of items) {
    if (item.submenu) out.push(...leaves(item.submenu));
    else out.push(item);
  }
  return out;
}

/** The shape crust's `menu.setAppMenu` accepts: no handlers cross the bridge. */
export function toSpec(items: readonly MenuItem[]): Record<string, unknown>[] {
  return items.map((item) => {
    const spec: Record<string, unknown> = { label: item.label, id: item.id };
    if (item.accelerator) spec.accelerator = item.accelerator;
    if (item.submenu) spec.submenu = toSpec(item.submenu);
    return spec;
  });
}
