// Session tabs: a 30px strip above the transcript. The open set and its order live in
// sessionStorage for this window; the session log is never touched by a close. No app launch,
// no network: the store is plain data and the strip is plain DOM.

export const OPEN_KEY = "perch-crust:tabs:open";
export const RECENT_KEY = "perch-crust:tabs:recent";
const RECENT_LIMIT = 5;

function readList(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeList(storage, key, list) {
  try {
    storage?.setItem(key, JSON.stringify(list));
  } catch {
    // A private WebView may refuse storage; the in-memory set still works.
  }
}

/** Pure tab order + the recently-closed stack. Right neighbour first, then left. */
export function createTabStore(storage = globalThis.sessionStorage) {
  let open = readList(storage, OPEN_KEY);
  let recent = readList(storage, RECENT_KEY);
  const listeners = new Set();
  const notify = () => Array.from(listeners).forEach((fn) => fn());
  const persist = () => {
    writeList(storage, OPEN_KEY, open);
    writeList(storage, RECENT_KEY, recent);
    notify();
  };
  return {
    get open() {
      return open.slice();
    },
    get recent() {
      return recent.slice();
    },
    has: (id) => open.includes(id),
    add(id) {
      if (typeof id !== "string" || !id || open.includes(id)) return false;
      open.push(id);
      recent = recent.filter((entry) => entry !== id);
      persist();
      return true;
    },
    close(id) {
      const at = open.indexOf(id);
      if (at < 0) return { next: null, closed: false };
      open.splice(at, 1);
      recent = [id, ...recent.filter((entry) => entry !== id)].slice(0, RECENT_LIMIT);
      const next = open[at] ?? open[at - 1] ?? null;
      persist();
      return { next, closed: true };
    },
    // Backgrounding only drops the tab. The session keeps running and its unread
    // count comes from the log, so no poll stop, no close and no backend write.
    background(id) {
      const at = open.indexOf(id);
      if (at < 0) return false;
      open.splice(at, 1);
      writeList(storage, OPEN_KEY, open);
      notify();
      return true;
    },
    reopen() {
      const id = recent[0];
      if (!id) return null;
      recent = recent.slice(1);
      if (!open.includes(id)) open.push(id);
      persist();
      return id;
    },
    at(index) {
      return Number.isInteger(index) && index > 0 ? open[index - 1] ?? null : null;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** Mount the strip into `host`; absent host keeps boot green in the small test DOM. */
export function mount(host, ctx, { openSession, stopPoll, storage } = {}) {
  if (!host) return null;
  const store = createTabStore(storage);
  const sessionsOf = () => {
    const list = ctx.state?.get("sessions");
    return Array.isArray(list) ? list : [];
  };
  const titleOf = (id) => sessionsOf().find((session) => session.id === id)?.title ?? id;
  const activeId = () => ctx.state?.get("activeId");

  function render() {
    host.replaceChildren();
    const active = activeId();
    const running = ctx.state?.get("turn") === "running";
    for (const id of store.open) {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-label", titleOf(id));
      tab.setAttribute("aria-selected", String(id === active));
      tab.setAttribute("data-tab-id", id);
      const label = document.createElement("span");
      label.className = "tab-label";
      label.textContent = titleOf(id);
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
      close.setAttribute("aria-label", `Close ${titleOf(id)}`);
      close.textContent = "×";
      close.addEventListener("click", (event) => { event.stopPropagation?.(); void commands.close(id); });
      const more = document.createElement("span");
      more.className = "tab-more";
      more.setAttribute("role", "button");
      more.setAttribute("tabindex", "-1");
      more.setAttribute("aria-label", `Move ${titleOf(id)} to background`);
      more.textContent = "⋯";
      more.addEventListener("click", (event) => { event.stopPropagation?.(); void commands.background(id); });
      tab.append(more, close);
      tab.addEventListener("click", () => void commands.activate(id));
      // Right-click is the same background action; the tab leaves, the session does not.
      tab.addEventListener("contextmenu", (event) => { event.preventDefault?.(); void commands.background(id); });
      host.append(tab);
    }
  }

  const commands = {
    activeId,
    add(id) {
      if (store.add(id)) render();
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
      render();
      if (next) {
        await openSession?.(next);
        return;
      }
      // Closing the last tab empties the transcript. The session itself survives.
      stopPoll?.();
      ctx.state?.patch({ activeId: null, items: [], cursor: 0, turn: "idle" });
    },
    async reopen() {
      const id = store.reopen();
      if (!id) return;
      render();
      await openSession?.(id);
    },
    activateAt(index) {
      const id = store.at(index);
      if (id) void openSession?.(id);
    },
  };

  store.subscribe(render);
  ctx.subscribe((keys) => {
    if (keys.includes("activeId") || keys.includes("sessions") || keys.includes("turn")) render();
  });
  render();
  return commands;
}

/** ctx.command router extension. Tab actions stay in the strip; everything else delegates. */
export function wrapTabsRouter(router, tabs) {
  if (!tabs) return router;
  return (name, payload = {}) => {
    if (name === "tab.close") return tabs.close(payload.id ?? tabs.activeId());
    if (name === "tab.background") return tabs.background(payload.id ?? tabs.activeId());
    if (name === "tab.reopen") return tabs.reopen();
    if (name === "tab.activate") return tabs.activateAt(payload.index);
    return router(name, payload);
  };
}
