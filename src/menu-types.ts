/**
 * Menu data types, split out of `menu-tree.ts` to keep both files under the line cap. The builder
 * there re-exports every name here, so importers keep depending on `menu-tree.ts`.
 */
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
