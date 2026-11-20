/**
 * The menu as data. crust 0.2.6's menu grammar (`node_modules/crust/src/plugins/menu-spec.ts`)
 * has labels, ids, separators and accelerators but no `role`, so native edit roles are omitted
 * rather than replaced with a handler doing something else.
 *
 * Every leaf names an app command. `menu.ts` binds those names to actions; the tree stays plain
 * data so a test proves item → action without AppKit.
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
  return [
    {
      label: "App",
      id: "app",
      submenu: [leaf("Quit perch", "app.quit", "Cmd+Q")],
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
      ],
    },
    {
      label: "Session",
      id: "session",
      submenu: [
        leaf("New Session", "session.new", "Cmd+N"),
        leaf("Compact Session", "session.compact"),
        leaf("Undo Turn", "session.undo"),
      ],
    },
    {
      label: "Help",
      id: "help",
      submenu: [
        help("Keyboard Shortcuts", "keybinds", "help.shortcuts"),
        help("About perch", "about", "help.about"),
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
