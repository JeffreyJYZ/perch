/** Tree → spec helpers, split out of menu-tree.ts to keep both files under the line cap. */
import type { MenuItem } from "./menu-tree.ts";

/** Selectable rows only: containers and separators are not click targets. */
export function leaves(items: readonly MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const item of items) {
    if (item.separator) continue;
    if (item.submenu) out.push(...leaves(item.submenu));
    else out.push(item);
  }
  return out;
}

/** The shape crust's `menu.setAppMenu` accepts: no handlers cross the bridge. */
export function toSpec(items: readonly MenuItem[]): Record<string, unknown>[] {
  return items.map((item) => {
    const spec: Record<string, unknown> = { label: item.label, id: item.id };
    if (item.separator) spec.separator = true;
    if (item.accelerator) spec.accelerator = item.accelerator;
    if (item.submenu) spec.submenu = toSpec(item.submenu);
    return spec;
  });
}
