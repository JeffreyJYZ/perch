// Session tab layout modes: the compact row and its Appearance control. Split from
// tabs.js so neither passes the 200-line cap. No app launch, no network: plain DOM
// plus one settings.save call.

import { overflowIcon, tabMenuKeys } from "./tab-menu-focus.js";

export const TAB_MODES = ["strip", "compact", "hidden"];
export const tabStripOf = (value) => TAB_MODES.includes(value) ? value : "strip";

// The mounted strip registers a setter so the Appearance control applies a new mode
// at once, before the settings echo comes back from the save.
let liveStrip = null;
export function bindTabStrip(controller) {
  liveStrip = controller;
  return () => { if (liveStrip === controller) liveStrip = null; };
}
export function applyTabStrip(mode) { liveStrip?.setMode(mode); }

/** Compact: one row with the active title, an open count, and a menu of the other tabs. */
export function renderCompact(host, store, view, state, commands, redraw) {
  host.replaceChildren();
  host.classList.add("tab-strip--compact");
  const open = store.open;
  const active = view.activeId();
  const title = document.createElement("span");
  title.className = "tab-compact-title";
  title.textContent = active && open.includes(active)
    ? view.titleOf(active)
    : open[0] ? view.titleOf(open[0]) : "No sessions";
  const count = document.createElement("span");
  count.className = "tab-compact-count";
  count.textContent = `${open.length} open`;
  const others = open.filter((entry) => entry !== active);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "tab-overflow tab-compact-more";
  more.setAttribute("aria-label", "Other tabs");
  more.title = "Other tabs";
  more.setAttribute("aria-haspopup", "menu");
  more.setAttribute("aria-expanded", String(state.menuOpen));
  more.append(overflowIcon(document));
  const closeMenu = () => {
    state.menuOpen = false;
    state.returnFocus = true; // focus the button the next redraw creates
    redraw();
  };
  more.addEventListener("click", (event) => {
    event.stopPropagation?.();
    const opening = !state.menuOpen;
    state.menuOpen = opening;
    state.menuFocus = opening;
    if (!opening) more.focus?.();
    redraw();
  });
  // With no other tabs the overflow would sit alone at the column edge. Hide it.
  if (others.length) host.append(title, count, more);
  else {
    state.menuOpen = false;
    host.append(title, count);
  }
  if (state.returnFocus) {
    more.focus?.();
    state.returnFocus = false;
  }
  if (state.menuOpen) {
    const menu = document.createElement("div");
    menu.className = "tab-menu tab-compact-menu";
    menu.setAttribute("role", "menu");
    const items = [];
    for (const id of open.filter((entry) => entry !== active)) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "tab-menu-item";
      item.setAttribute("role", "menuitem");
      item.setAttribute("data-tab-id", id);
      item.textContent = view.titleOf(id);
      item.addEventListener("click", (event) => {
        event.stopPropagation?.();
        void commands.activate(id);
        closeMenu(); // last redraw owns the button that receives focus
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
}

const LABELS = { strip: "Strip", compact: "Compact", hidden: "Hidden" };
const message = (e) => e == null ? "could not save" : typeof e === "string" ? e : e.message || String(e);

/** Appearance control: applies the mode now and saves it. Strip writes no stored key. */
export function mountTabStripAppearance(ctx) {
  const wrap = document.createElement("div");
  wrap.className = "field settings-appearance-tabs";
  wrap.id = "section-appearance-tabs";
  const label = document.createElement("label");
  label.className = "field-label";
  label.textContent = "Session tabs";
  const select = document.createElement("select");
  select.className = "field-input";
  select.setAttribute("aria-label", "Session tabs");
  for (const mode of TAB_MODES) {
    const option = document.createElement("option");
    option.value = mode;
    option.textContent = LABELS[mode];
    select.append(option);
  }
  const note = document.createElement("p");
  note.className = "control-note";
  note.setAttribute("aria-live", "polite");
  wrap.append(label, select, note);

  const settingsOf = () => ctx.state?.settings ?? ctx.state?.get?.("settings");
  let mode = tabStripOf(settingsOf()?.tabStrip);
  select.value = mode;
  function commit(next) {
    mode = next;
    select.value = mode;
    note.textContent = "";
    applyTabStrip(mode);
    // Strip has no stored value: send an empty patch, never the string "strip".
    const patch = mode === "strip" ? {} : { tabStrip: mode };
    try {
      void Promise.resolve(ctx.command("settings.save", patch)).catch((e) => {
        note.textContent = "Session tabs: " + message(e);
      });
    } catch (e) {
      note.textContent = "Session tabs: " + message(e);
    }
  }
  select.addEventListener("change", () => commit(tabStripOf(select.value)));
  function render(settings) {
    const next = tabStripOf(settings?.tabStrip);
    if (next !== mode) { mode = next; select.value = mode; }
  }
  ctx.subscribe?.((keys) => {
    if (Array.isArray(keys) && !keys.includes("settings")) return;
    render(settingsOf());
  });
  return { element: wrap, read: () => (mode === "strip" ? {} : { tabStrip: mode }), render };
}
