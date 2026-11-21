/**
 * The menu as data. crust 0.2.6's menu grammar (`node_modules/crust/src/plugins/menu-spec.ts`)
 * has labels, ids, separators and accelerators but no `role`, so native edit roles are omitted
 * rather than replaced with a handler doing something else.
 * Most leaves name an app command. `menu.ts` binds those names to actions; the tree stays plain
 * data so a test proves item → action without AppKit. Other rows park a page action on the
 * ui-state channel; the page's tick drains the mailbox.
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
  /** crust's menu-spec draws a native separator; no selection id is dispatched for it. */
  separator?: boolean;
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
  // Help rows park section-scoped settings.open on the ui-state channel; no backend command is invented.
  const help = (label: string, section: string, id: string): MenuItem => ({
    label,
    id,
    onClick: () => push("settings.open", { section }),
  });
  // `id` is the unique native selection; `action` is the page command the row reuses (logs, reload, docs).
  const park = (label: string, action: string, id: string = action): MenuItem => ({
    label,
    id,
    onClick: () => push(action),
  });
  // A separator is spec data, not a selectable row; leaves() skips it.
  const separator = (id: string): MenuItem => ({ label: "", id, separator: true });
  // Window rows park a plugin op: the label/grant travel with the document, so the backend cannot
  // call window.minimize itself. `fullscreen` first reads isFullscreen, then sets the inverse.
  const windowRow = (
    label: string,
    op: "minimize" | "maximize" | "close" | "fullscreen",
    id: string = `window.${op}`,
  ): MenuItem => ({
    label,
    id,
    onClick: () => push("window", { op }),
  });
  // File, Go, Edit and View rows park a page action the tick hands to its commander; no backend command is invented.
  const pageRow = (label: string, action: string, accelerator?: string): MenuItem => ({
    label,
    id: action,
    accelerator,
    onClick: () => push(action),
  });
  // Cut/Copy/Delete/Select All are page edits: each parks an action the page runs against
  // the focused editable or the transcript selection. Delete alone needs a real selection.
  // Undo/Redo stay backend commands and are kept. No Edit row claims a standard editing
  // accelerator: a native menu accelerator swallows the keystroke before WebKit's own
  // editing command can handle it. Paste is the platform's own Cmd+V, not a page action,
  // so it has no row and no handler.
  const edit = [
    pageRow("Cut", "edit.cut"),
    pageRow("Copy", "edit.copy"),
    pageRow("Delete", "edit.delete"),
    pageRow("Select All", "edit.selectAll"),
    leaf("Undo", "edit.undo"),
  ];
  // The row only exists once the redo command lands; COMMANDS is that single source of truth.
  if (commands.includes("redo")) edit.push(leaf("Redo", "edit.redo"));
  return [
    {
      label: "App",
      id: "app",
      submenu: [
        help("About perch", "about", "app.about"),
        park("Reload configuration", "config.reload", "app.reload"),
        // Same parked action as Help's logs row: one handler in the page's command router.
        park("Open logs folder", "help.logs", "app.logs"),
        separator("app.separator"),
        leaf("Quit perch", "app.quit", "Cmd+Q"),
      ],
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
        // Sidebar and Terminal park the names the chord and palette already answer.
        pageRow("Toggle Sidebar", "sidebar.toggle"),
        pageRow("Terminal", "terminal.toggle"),
        separator("view.separator"),
        leaf("Zoom In", "view.zoomIn", "Cmd+="),
        leaf("Zoom Out", "view.zoomOut", "Cmd+-"),
        leaf("Actual Size", "view.zoomReset", "Cmd+0"),
        windowRow("Toggle Fullscreen", "fullscreen"),
        park("Reload Configuration", "config.reload", "view.reload"),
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
        park("Documentation", "help.docs"),
        park("Open logs folder", "help.logs"),
      ],
    },
  ];
}

export { leaves, toSpec } from "./menu-spec.ts";
