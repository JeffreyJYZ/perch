/**
 * The native adapter. The menu tree lives in `menu-tree.ts` as data; this file binds each leaf to
 * an action, drives crust's AppKit adapter, and parks page-surface actions in the ui-state mailbox
 * so the page's tick opens them. Selection and page clicks reach the same backend commands.
 */
import type { App } from "crust";
import { createMenuPlugin, type MenuAdapter } from "crust/plugin";
import * as sessions from "./store/session.ts";
import type { NativeLoader } from "./notify.ts";
import { push } from "./ui-state.ts";

export {
  ACTION_NAMES,
  buildMenu,
  leaves,
  toSpec,
  type MenuAction,
  type MenuActionName,
  type MenuActions,
  type MenuItem,
} from "./menu-tree.ts";
import { buildMenu, leaves, toSpec, type MenuActions, type MenuItem } from "./menu-tree.ts";

/** Appended at install time so the data-only tree in menu-tree.ts keeps its fixed rows. */
const OPEN_IN_WINDOW = "session.openInNewWindow";

function windowLabel(id: string): string {
	return `session-${id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40)}`;
}

/** The row parks one action; the page turns it into window.create with the window grant. */
function openInNewWindowAction(
	enqueue: (action: string, args?: Record<string, unknown>) => unknown,
	note?: (line: string) => void,
): () => void {
	return () => {
		const id = currentSessionId();
		if (!id) {
			note?.("No session to open in a new window.");
			return;
		}
		enqueue("window.create", {
			label: windowLabel(id),
			title: `perch — ${id}`,
			url: `/?session=${encodeURIComponent(id)}`,
		});
	};
}

function withNewWindowLeaf(tree: MenuItem[], onClick: () => void): MenuItem[] {
	const row: MenuItem = {
		label: "Open Session in New Window",
		id: OPEN_IN_WINDOW,
		onClick,
	};
	return tree.map((item) =>
		item.id === "session" ? { ...item, submenu: [...(item.submenu ?? []), row] } : item,
	);
}

/** Most recently touched session: the id a menu action needs when no page is in scope. */
function currentSessionId(): string {
  return (
    [...sessions.list()].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? ""
  );
}

/** Menu selections and page clicks reach these same commands through `app.invoke`. */
export function menuActions(
  app: App,
  enqueue: (action: string, args?: Record<string, unknown>) => unknown = push,
): MenuActions {
  return {
    "app.quit": () => app.invoke("quit"),
    "edit.undo": () => app.invoke("undo", { id: currentSessionId() }),
    "edit.redo": () => app.invoke("redo", { id: currentSessionId() }),
    "view.settings": () => enqueue("settings.open"),
    "view.search": () => enqueue("search.open"),
    // The zoom rows keep their ids but park a page action: zoom is a root-element
    // style, and only the document that owns it can apply it.
    "view.zoomIn": () => enqueue("view.zoomIn"),
    "view.zoomOut": () => enqueue("view.zoomOut"),
    "view.zoomReset": () => enqueue("view.zoomReset"),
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
  const tree = withNewWindowLeaf(buildMenu(actions), openInNewWindowAction(push, note));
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
