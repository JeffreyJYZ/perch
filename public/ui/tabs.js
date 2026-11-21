// Session tabs: a 30px strip above the transcript. The open set and its order live in
// sessionStorage for this window; the session log is never touched by a close. No app launch,
// no network: the store is plain data and the strip is plain DOM.

import { createTabStore } from "./tabs-store.js";
import { openSet as appOpenSet } from "./open-set.js";
import { createStrip } from "./tabs-render.js";
import { bindTabStrip, renderCompact, tabStripOf } from "./tabs-modes.js";
export { OPEN_KEY, RECENT_KEY, createTabStore, CLOSE_GROUPS } from "./tabs-store.js";
export { tabStripOf, mountTabStripAppearance } from "./tabs-modes.js";

/** Mount the strip into `host`; absent host keeps boot green in the small test DOM. */
export function mount(host, ctx, { openSession, stopPoll, storage, openSet = appOpenSet } = {}) {
  if (!host) return null;
  const store = createTabStore(storage);
  const sessionsOf = () => {
    const list = ctx.state?.get("sessions");
    return Array.isArray(list) ? list : [];
  };
  const titleOf = (id) => sessionsOf().find((session) => session.id === id)?.title ?? id;
  const activeId = () => ctx.state?.get("activeId");
  // Stored ids are pruned before first render; the app-level set supplies pre-mount ids.
  let knownIds = new Set(sessionsOf().map((session) => session.id));
  store.pruneTo(new Set([...knownIds, ...(openSet?.pending ?? [])]));
  const status = document.createElement?.("span");
  if (status) {
    status.className = "sr-only";
    status.setAttribute("role", "status");
  }
  const state = { menuOpen: false, dragId: null, dropAfter: false };
  const announce = (text) => {
    if (status) status.textContent = text;
  };
  const view = {
    titleOf,
    activeId,
    status,
    announce,
    running: () => ctx.state?.get("turn") === "running",
  };
  let strip;
  const settingsOf = () => ctx.state?.settings ?? ctx.state?.get?.("settings");
  let mode = tabStripOf(settingsOf()?.tabStrip);

  const commands = {
    activeId,
    add(id) {
      if (store.add(id)) redraw();
    },
    activate(id) {
      if (store.has(id)) void openSession?.(id);
    },
    background(id = activeId()) {
      return store.background(id);
    },
    async close(id = activeId()) {
      const { next, closed } = store.close(id);
      if (!closed) return;
      redraw();
      if (next) {
        await openSession?.(next);
        return;
      }
      // Closing the last tab empties the transcript. The session itself survives.
      stopPoll?.();
      ctx.state?.patch({ activeId: null, items: [], cursor: 0, turn: "idle" });
    },
    async closeGroup(id = activeId(), which = "others") {
      const { closed, removed, next } = store.closeGroup(id, which);
      if (!closed) return;
      state.menuOpen = false;
      redraw();
      const current = activeId();
      if (!store.has(current)) {
        const target = store.has(next) ? next : store.open[0];
        if (target) await openSession?.(target);
      }
      return removed;
    },
    async reopen() {
      const id = store.reopen();
      if (!id) return;
      redraw();
      await openSession?.(id);
    },
    activateAt(index) {
      const id = store.at(index);
      if (id) void openSession?.(id);
    },
    move(from, to) {
      const ok = store.move(from, to);
      if (ok) redraw();
      return ok;
    },
    moveActive(direction = 1) {
      const id = activeId();
      const from = store.open.indexOf(id);
      const to = from + (direction >= 0 ? 1 : -1);
      if (from < 0 || to < 0 || to >= store.open.length) return false; // clamp at the ends
      if (!store.move(from, to)) return false;
      redraw();
      announce(`Moved ${titleOf(id)} to position ${to + 1}`);
      return true;
    },
  };

  strip = createStrip(host, store, view, state, commands);
  function redraw() {
    if (mode === "hidden") {
      host.replaceChildren();
      host.hidden = true;
      host.setAttribute?.("hidden", "");
      host.classList?.add("tab-strip--hidden");
      host.classList?.remove("tab-strip--compact");
      return;
    }
    host.hidden = false;
    host.removeAttribute?.("hidden");
    host.classList?.remove("tab-strip--hidden");
    if (mode === "compact") {
      renderCompact(host, store, view, state, commands, redraw);
      return;
    }
    host.classList?.remove("tab-strip--compact");
    strip();
  }
  function setMode(next) {
    const wanted = tabStripOf(next);
    if (wanted === mode) return;
    mode = wanted;
    state.menuOpen = false;
    redraw();
  }
  bindTabStrip({ setMode });
  const onKey = (event) => {
    if (!event?.altKey || !event.shiftKey) return false;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return false;
    event.preventDefault?.();
    commands.moveActive(event.key === "ArrowRight" ? 1 : -1);
    return true;
  };
  host.addEventListener("keydown", (event) => {
    if (onKey(event)) event.__tabsHandled = true;
  });
  globalThis.document?.addEventListener?.("keydown", (event) => {
    if (!event.__tabsHandled) onKey(event);
  });

  // Flush queued boot creates as one batch: one render after the last one resolves.
  openSet?.attach((ids) => {
    let changed = false;
    for (const id of ids) changed = store.add(id) || changed;
    if (changed) redraw();
  });
  store.subscribe(redraw);
  ctx.subscribe((keys) => {
    if (Array.isArray(keys) && !keys.includes("activeId") && !keys.includes("sessions") &&
      !keys.includes("turn") && !keys.includes("settings")) return;
    if (!Array.isArray(keys) || keys.includes("sessions")) {
      const current = new Set(sessionsOf().map((session) => session.id));
      for (const id of knownIds) if (!current.has(id)) store.discard(id);
      knownIds = current;
    }
    const next = tabStripOf(settingsOf()?.tabStrip);
    if (next !== mode) { mode = next; state.menuOpen = false; }
    redraw();
  });
  redraw();
  return commands;
}

const CLOSE_PREFIX = "tab.close.";
const CLOSE_ALIASES = {
  "tab.closeOthers": "others",
  "tab.closeRight": "right",
  "tab.closeLeft": "left",
  "tab.closeBelow": "below",
};
/** ctx.command router extension. Tab actions stay in the strip; everything else delegates. */
export function wrapTabsRouter(router, tabs) {
  if (!tabs) return router;
  return (name, payload = {}) => {
    if (name === "tab.close") return tabs.close(payload.id ?? tabs.activeId());
    if (name === "tab.background") return tabs.background(payload.id ?? tabs.activeId());
    if (name === "tab.reopen") return tabs.reopen();
    if (name === "tab.activate") return tabs.activateAt(payload.index);
    if (name === "tab.move") return tabs.move(payload.from, payload.to);
    if (name === "tab.moveActive") return tabs.moveActive(payload.direction ?? 1);
    if (name === "tab.closeGroup") {
      return tabs.closeGroup(payload.id ?? tabs.activeId(), payload.which);
    }
    if (CLOSE_ALIASES[name]) {
      return tabs.closeGroup(payload.id ?? tabs.activeId(), CLOSE_ALIASES[name]);
    }
    if (name.startsWith(CLOSE_PREFIX)) {
      return tabs.closeGroup(payload.id ?? tabs.activeId(), name.slice(CLOSE_PREFIX.length));
    }
    return router(name, payload);
  };
}
