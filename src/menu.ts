/**
 * The application menu, as data first and a native adapter second.
 *
 * crust 0.2.6's menu grammar (`node_modules/crust/src/plugins/menu-spec.ts`) has labels, ids,
 * separators and accelerators but **no `role` field**. Native edit commands (Cut, Copy, Paste,
 * Select All) therefore cannot be requested through it, and are omitted below rather than
 * replaced with a handler that would do something else.
 *
 * Every leaf carries the name of an app command. `buildMenu` binds it to an injected action;
 * `main.ts` supplies actions that call `app.invoke`, so a selection and a page call run the same
 * handler. The tree is plain data, so a test proves item → action without AppKit.
 */

import type { App } from "crust";
import { createMenuPlugin, type MenuAdapter } from "crust/plugin";
import { log } from "./log.ts";
import * as sessions from "./store/session.ts";
import type { NativeLoader } from "./notify.ts";

export const ACTION_NAMES = [
  "app.quit",
  "edit.undo",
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
export function buildMenu(actions: MenuActions): MenuItem[] {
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
  return [
    {
      label: "App",
      id: "app",
      submenu: [leaf("Quit perch", "app.quit", "Cmd+Q")],
    },
    {
      label: "Edit",
      id: "edit",
      submenu: [leaf("Undo", "edit.undo", "Cmd+Z")],
    },
    {
      label: "View",
      id: "view",
      submenu: [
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

/** Most recently touched session: the id a menu action needs when no page is in scope. */
function currentSessionId(): string {
  return (
    [...sessions.list()].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? ""
  );
}

/** Menu selections and page clicks reach these same commands through `app.invoke`. */
export function menuActions(app: App): MenuActions {
  return {
    "app.quit": () => app.invoke("quit"),
    "edit.undo": () => app.invoke("undo", { id: currentSessionId() }),
    "view.zoomIn": () => app.invoke("zoom", { delta: 1 }),
    "view.zoomOut": () => app.invoke("zoom", { delta: -1 }),
    "view.zoomReset": () => app.invoke("zoom", { reset: true }),
    "session.new": async () => {
      const picked = (await app.invoke("worktree.pick")) as {
        path?: string | null;
      };
      if (!picked?.path) return { ok: false, reason: "no folder picked" };
      return await app.invoke("session.new", { worktree: picked.path });
    },
    "session.compact": () => app.invoke("compact", { id: currentSessionId() }),
    "session.undo": () => app.invoke("undo", { id: currentSessionId() }),
  };
}

/** Install the native bar with crust's own AppKit adapter. No adapter, no bar, no fake. */
export async function installDesktopMenu(
  app: App,
  native: NativeLoader,
  appName: string,
  note: (line: string) => void,
): Promise<boolean> {
  if (process.platform !== "darwin") return false;
  const source = await native<{
    darwinMenuAdapter: (options?: { appName?: string }) => MenuAdapter;
  }>("platform/darwin/menu-api.ts");
  if (!source) return false;
  installMenu({
    adapter: source.darwinMenuAdapter({ appName }),
    actions: menuActions(app),
    note,
  });
  return true;
}

export interface MenuInstallOptions {
  adapter: MenuAdapter;
  actions: MenuActions;
  note?: (line: string) => void;
}

/**
 * Install the bar. Selection ids are the action names, so one lookup finds the handler; a thrown
 * action is named once and never escapes into AppKit's callback (an exception there aborts the
 * process). Returns the adapter's unsubscribe.
 */
export function installMenu({
  adapter,
  actions,
  note,
}: MenuInstallOptions): () => void {
  const tree = buildMenu(actions);
  const byId = new Map(leaves(tree).map((item) => [item.id, item]));
  const result = createMenuPlugin(adapter).commands.setAppMenu({
    items: toSpec(tree),
  });
  if (result && "ok" in result && result.ok === false) {
    note?.(
      `menu.setAppMenu: ${"message" in result ? String(result.message) : "refused"}`,
    );
  }
  // The plugin installs its own onSelect sink in its constructor. Register ours afterwards:
  // darwinMenuAdapter holds one route, so an earlier handler would be silently replaced.
  return adapter.onSelect((id) => {
    const item = byId.get(id);
    if (!item?.onClick) {
      note?.(`menu: no action for "${id}"`);
      return;
    }
    void Promise.resolve()
      .then(() => item.onClick?.())
      .catch((error) => note?.(`menu ${id}: ${String(error)}`));
  });
}
