// DOM construction for the tab strip. Re-renders from the store; no app launch, no
// network. Reordering changes the store's order, so DOM, keyboard and reading order
// stay aligned — there is no CSS `order` trick.

import { CLOSE_GROUPS } from "./tabs-store.js";
import { overflowIcon, tabMenuKeys } from "./tab-menu-focus.js";

export const tabNodes = (host) => host.children.filter((node) => node.classList?.contains("tab"));

/** Build the strip once per state change. `state` holds the transient menu/drag flags. */
export function createStrip(host, store, view, state, commands) {
  const clearDrag = () => {
    state.dragId = null;
    state.dropAfter = false;
    for (const node of tabNodes(host)) node.classList.remove("dragging", "drop-before", "drop-after");
  };

  return function render() {
    host.replaceChildren();
    host.classList?.toggle("has-menu", state.menuOpen);
    const active = view.activeId();
    const running = view.running();
    for (const id of store.open) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-label", `${view.titleOf(id)} — Alt+Shift+arrows to reorder`);
      tab.setAttribute("aria-selected", String(id === active));
      tab.setAttribute("data-tab-id", id);
      tab.setAttribute("draggable", "true");
      tab.tabIndex = 0;
      const label = document.createElement("span");
      label.className = "tab-label";
      label.textContent = view.titleOf(id);
      tab.append(label);
      if (id === active && running) {
        const dot = document.createElement("span");
        dot.className = "tab-running";
        dot.setAttribute("aria-label", "running");
        tab.append(dot);
      }
      const close = document.createElement("span");
      close.className = "tab-close";
      close.setAttribute("role", "button");
      close.setAttribute("tabindex", "-1");
      close.setAttribute("aria-label", `Close ${view.titleOf(id)}`);
      close.textContent = "×";
      close.addEventListener("click", (event) => { event.stopPropagation?.(); void commands.close(id); });
      const more = document.createElement("span");
      more.className = "tab-more";
      more.setAttribute("role", "button");
      more.setAttribute("tabindex", "-1");
      more.setAttribute("aria-label", `Move ${view.titleOf(id)} to background`);
      more.textContent = "⋯";
      more.addEventListener("click", (event) => { event.stopPropagation?.(); void commands.background(id); });
      tab.append(more, close);
      tab.addEventListener("click", () => void commands.activate(id));
      // Right-click is the same background action; the tab leaves, the session does not.
      tab.addEventListener("contextmenu", (event) => { event.preventDefault?.(); void commands.background(id); });

      // A drop is "after" only when the pointer is past this tab's midpoint. Without
      // layout (the small test DOM) the last dragover choice is kept.
      const midpointPast = (event) => {
        const rect = tab.getBoundingClientRect?.();
        return Boolean(rect && typeof event.clientX === "number" &&
          event.clientX > rect.left + rect.width / 2);
      };
      tab.addEventListener("dragstart", (event) => {
        state.dragId = id;
        tab.classList.add("dragging");
        event.dataTransfer?.setData?.("text/plain", id);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
      });
      tab.addEventListener("dragover", (event) => {
        if (!state.dragId || state.dragId === id) return;
        event.preventDefault?.();
        state.dropAfter = midpointPast(event);
        for (const node of tabNodes(host)) node.classList.remove("drop-before", "drop-after");
        tab.classList.add(state.dropAfter ? "drop-after" : "drop-before");
      });
      tab.addEventListener("drop", (event) => {
        if (!state.dragId) return;
        event.preventDefault?.();
        const from = store.open.indexOf(state.dragId);
        const at = store.open.indexOf(id);
        const insertAt = at + (midpointPast(event) || state.dropAfter ? 1 : 0);
        const to = insertAt > from ? insertAt - 1 : insertAt;
        const id2 = state.dragId;
        if (commands.move(from, to)) view.announce(`Moved ${view.titleOf(id2)} to position ${to + 1}`);
        clearDrag();
      });
      tab.addEventListener("dragend", clearDrag);
      host.append(tab);
    }

    // No open tabs means nothing to close: an overflow button here floats at the
    // column edge above an empty transcript. Never render that orphan control.
    if (!store.open.length) {
      state.menuOpen = false;
      if (view.status) host.append(view.status);
      return;
    }
    const overflow = document.createElement("button");
    overflow.type = "button";
    overflow.className = "tab-overflow";
    overflow.setAttribute("aria-label", "Close tabs");
    overflow.title = "Close tabs";
    overflow.setAttribute("aria-haspopup", "menu");
    overflow.setAttribute("aria-expanded", String(state.menuOpen));
    overflow.append(overflowIcon(document));
    const closeMenu = () => {
      state.menuOpen = false;
      state.returnFocus = true; // focus goes to the button the next render creates
      render();
    };
    overflow.addEventListener("click", (event) => {
      event.stopPropagation?.();
      const opening = !state.menuOpen;
      state.menuOpen = opening;
      state.menuFocus = opening;
      if (!opening) overflow.focus?.();
      render();
    });
    host.append(overflow);
    if (state.returnFocus) {
      overflow.focus?.();
      state.returnFocus = false;
    }
    if (state.menuOpen) {
      const menu = document.createElement("div");
      menu.className = "tab-menu";
      menu.setAttribute("role", "menu");
      const items = [];
      for (const [kind, label] of CLOSE_GROUPS) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "tab-menu-item";
        item.setAttribute("role", "menuitem");
        item.setAttribute("data-close-group", kind);
        item.textContent = label;
        item.addEventListener("click", (event) => {
          event.stopPropagation?.();
          void commands.closeGroup(view.activeId(), kind);
          closeMenu(); // last render owns the button that receives focus
        });
        menu.append(item);
        items.push(item);
      }
      menu.addEventListener("keydown", tabMenuKeys(() => items, closeMenu));
      host.append(menu);
      if (state.menuFocus) {
        items[0]?.focus?.();
        state.menuFocus = false;
      }
    }
    if (view.status) host.append(view.status);
  };
}
