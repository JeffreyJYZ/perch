// Session list. Reads ctx.state.sessions/activeId; every action goes through ctx.command.
// Unread dots come from unread.list; opening a session clears its dot and marks it seen.

import { keysInclude } from "./state-keys.js";
import { createSearch } from "./sidebar-search.js";
import {
  emptyLine,
  emptyMessage,
  filterByView,
  mountView,
  normalizeView,
} from "./sidebar-view.js";
import { drawGroups } from "./sidebar-groups.js";
import { mountPeek } from "./session-peek.js";
import { beginRename } from "./session-rename.js";
import { mountProjectsView } from "./projects-view.js";
import { mountRailTabs } from "./sidebar-tabs.js";
import { badge, msg } from "./sidebar-util.js";
import { mountPins } from "./sidebar-pins.js";
import { mountArchive } from "./sidebar-archive.js";
import { sessionLabel } from "./session-sub.js";

const REFRESH_MS = 2000;

export function mount(root, ctx) {
  const tools = document.createElement("div");
  tools.className = "sidebar-tools";
  const newBtn = document.createElement("button");
  newBtn.type = "button";
  newBtn.textContent = "New session";
  const note = document.createElement("p");
  note.className = "control-note";
  note.setAttribute("aria-live", "polite");
  tools.append(newBtn, note);

  const list = document.createElement("ul");
  list.className = "session-list";
  const filter = createSearch(list, render);
  let view = normalizeView(
    ctx.state?.settings?.sessionView ??
      ctx.state?.get?.("settings")?.sessionView,
  );
  const views = mountView(view, (next) => {
    view = next;
    render(); // optimistic: the view changes now, the save confirms later
    act("settings.save", { sessionView: next }, "Session view: could not save");
  });
  const pins = mountPins(views.element, render);
  const archive = mountArchive(views.element, render, note);
  root.append(tools, filter, views.element, list);
  mountRailTabs(ctx);
  const peek = mountPeek(list, ctx);

  // Projects is a chip in this pane, not a fourth rail tab. Skip in test DOMs
  // with no rail, so the three-segment view tests stay unchanged.
  const pane =
    typeof document.getElementById === "function"
      ? document.getElementById("session-pane")
      : null;
  if (pane)
    mountProjectsView(ctx, {
      viewFieldset: views.element,
      sessionList: list,
      onSelect(w) {
        filter.value = w;
        if (filter.dispatchEvent) filter.dispatchEvent(new Event("input"));
        else filter.fire?.("input");
      },
    });

  let armedId = null; // delete needs a second press
  let unread = {}; // id → events after the seen cursor
  let lastActive = ctx.state?.get("activeId") ?? null;
  let timer = null;
  const openState = new Map(); // worktree → <details> open, memory-only

  function act(name, args, fail) {
    note.textContent = "";
    try {
      Promise.resolve(ctx.command(name, args)).catch((e) => {
        note.textContent = fail + " — " + msg(e);
      });
    } catch (e) {
      note.textContent = fail + " — " + msg(e);
    }
  }
  const renameAct = {
    run: act,
    render,
    setNote(text) {
      note.textContent = text;
    },
  };

  newBtn.addEventListener("click", () =>
    act("session.new", undefined, "New session: no folder chosen"),
  );

  async function refresh() {
    if (typeof ctx.invoke !== "function") return;
    const answer = await ctx.invoke("unread.list");
    if (answer && typeof answer === "object" && !Array.isArray(answer)) {
      unread = answer;
      render();
    }
  }

  async function seen(id) {
    if (!id || typeof ctx.invoke !== "function") return;
    await ctx.invoke("unread.seen", { id });
  }

  function onActive(next) {
    const prev = lastActive;
    lastActive = next;
    if (next) {
      // Opening marks seen at the current tail. Clear the dot now, without a reload.
      if (unread[next]) {
        unread = { ...unread, [next]: 0 };
        render();
      }
      void seen(next).then(refresh);
    } else {
      void refresh();
    }
    // Leaving a session marks it seen at its tail, so events watched while open
    // do not become unread the moment the person switches away. A deleted one is gone.
    if (
      prev &&
      prev !== next &&
      (ctx.state.sessions || []).some((s) => s.id === prev)
    ) {
      void seen(prev);
    }
  }

  function render() {
    const all = ctx.state.sessions || [];
    const sessions = filterByView(
      archive.apply(pins.apply(all), all),
      view,
      unread,
    );
    const empty = emptyMessage(view);
    if (empty && sessions.length === 0) {
      list.replaceChildren(emptyLine(empty));
      return;
    }
    drawGroups(list, filter, sessions, ctx.state.activeId, row, openState);
  }

  function row(s, isActive) {
    const title = s.title || "Untitled session";
    const li = document.createElement("li");
    li.className = "session-row" + (isActive ? " is-active" : "");
    li.setAttribute("data-session-id", s.id);

    const select = document.createElement("button");
    select.type = "button";
    select.className = "session-title";
    select.textContent = title;
    select.title = (s.worktree || "") + "\n" + (s.model || "");
    select.setAttribute("aria-current", isActive ? "true" : "false");
    select.addEventListener("click", () => {
      armedId = null;
      act("session.select", { id: s.id }, "Open session: could not open");
      archive.onOpen(s.id); // opening an archived row unarchives it, once
    });
    select.addEventListener("dblclick", () =>
      beginRename(li, select, title, s.id, renameAct),
    );

    const rename = document.createElement("button");
    rename.type = "button";
    rename.className = "session-action";
    rename.textContent = "Rename";
    rename.setAttribute("aria-label", "Rename " + title);
    rename.addEventListener("click", () =>
      beginRename(li, select, title, s.id, renameAct),
    );

    const del = document.createElement("button");
    del.type = "button";
    del.className = "session-action" + (armedId === s.id ? " is-armed" : "");
    del.textContent = armedId === s.id ? "Delete?" : "Delete";
    del.setAttribute(
      "aria-label",
      (armedId === s.id ? "Confirm delete of " : "Delete ") + title,
    );
    del.addEventListener("click", () => {
      if (armedId !== s.id) {
        armedId = s.id;
        note.textContent =
          "Delete " + title + ": press Delete again to confirm.";
        render();
        return;
      }
      armedId = null;
      act("session.delete", { id: s.id }, "Delete session: could not delete");
    });

    // CSS hides actions on opacity until hover/focus; no aria-hidden or display:none.
    const actions = document.createElement("span");
    actions.className = "session-actions";
    actions.append(rename, del, archive.button(s, title));
    li.append(sessionLabel(select, s));
    li.append(pins.button(s, title));
    const marker = isActive ? null : unread[s.id];
    const count = Number(marker) || 0;
    if (count > 0)
      li.append(
        badge(
          "unread-count",
          String(count),
          `${count} new event${count === 1 ? "" : "s"}`,
        ),
      );
    else if (marker && !Number.isFinite(Number(marker)))
      li.append(badge("unread-dot", "", "Unread activity"));
    li.append(actions);
    return li;
  }

  ctx.subscribe((keys) => {
    if (keysInclude(keys, "activeId")) onActive(ctx.state.get("activeId"));
    if (keysInclude(keys, "settings")) {
      view = normalizeView(ctx.state?.settings?.sessionView);
      views.set(view);
    }
    render();
  });
  if (typeof ctx.invoke === "function" && typeof setInterval === "function")
    timer = setInterval(() => void refresh(), REFRESH_MS);
  void refresh();
  render();
  return {
    refresh,
    stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      peek.stop();
    },
  };
}
