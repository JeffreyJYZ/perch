// Tab order + the recently-closed stack, as plain sessionStorage data. No app launch,
// no network: the strip re-renders from this store and never touches the session log.

/** Reconcile tabs with the sessions list. A boot seed or a list refresh must not turn
 * every stored session into a tab: only an announced session.new adds ids, in list
 * order. An id that disappears was a deleted session and leaves the strip. */
export function createSessionRegistry(store) {
  let known = null;
  let pendingNew = false;
  return {
    expectNew() { pendingNew = true; },
    reconcile(sessions) {
      const ids = Array.isArray(sessions)
        ? sessions.map((session) => session?.id).filter((id) => typeof id === "string" && id)
        : [];
      const seen = new Set(ids);
      if (known !== null) {
        const added = ids.filter((id) => !known.has(id));
        if (pendingNew && added.length) {
          for (const id of added) store.add(id);
          pendingNew = false;
        }
        for (const id of known) if (!seen.has(id)) store.discard(id);
      }
      known = seen;
    },
  };
}

export const OPEN_KEY = "perch-crust:tabs:open";
export const RECENT_KEY = "perch-crust:tabs:recent";
const RECENT_LIMIT = 5;

// The four group-close shapes exposed by the strip's overflow menu. "below" is the
// row's later neighbours, the same set as "right"; both are kept because the two
// labels come from different menus but must close the same set.
export const CLOSE_GROUPS = [
  ["others", "Close others"],
  ["right", "Close to the right"],
  ["left", "Close to the left"],
  ["below", "Close below"],
];
const GROUP_KINDS = new Set(CLOSE_GROUPS.map(([kind]) => kind));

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
  // Closed tabs go to the front of the stack in strip order, nearest first on a
  // group close, so reopen restores the neighbour the user just lost before the rest.
  const remember = (ids) => {
    recent = [...ids, ...recent.filter((entry) => !ids.includes(entry))].slice(0, RECENT_LIMIT);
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
      remember([id]);
      const next = open[at] ?? open[at - 1] ?? null;
      persist();
      return { next, closed: true };
    },
    // A deleted session leaves no tab to reopen. Drop quietly: no recent entry, no
    // neighbour activation, no openSession call.
    discard(id) {
      if (!open.includes(id)) return false;
      open = open.filter((entry) => entry !== id);
      recent = recent.filter((entry) => entry !== id);
      persist();
      return true;
    },
    // Group close never removes the pressed tab and never empties the strip. An
    // empty target set (pressed is the only tab, or nothing on that side) is a no-op.
    closeGroup(id, which) {
      const at = open.indexOf(id);
      if (at < 0 || !GROUP_KINDS.has(which)) return { next: null, closed: false, removed: [] };
      let removed;
      if (which === "others") removed = open.filter((entry) => entry !== id);
      else if (which === "left") removed = open.slice(0, at);
      else removed = open.slice(at + 1); // "right" and "below"
      if (removed.length === 0) return { next: null, closed: false, removed: [] };
      open = open.filter((entry) => !removed.includes(entry));
      remember(removed);
      persist();
      return { next: id, closed: true, removed };
    },
    // Move the tab at `from` to final index `to` in the resulting order.
    move(from, to) {
      if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
      if (from < 0 || to < 0 || from >= open.length || to >= open.length || from === to) return false;
      const [id] = open.splice(from, 1);
      open.splice(to, 0, id);
      persist();
      return true;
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
