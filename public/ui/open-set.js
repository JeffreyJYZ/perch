// App-level set of session ids created or opened in this window. The dev seam can resolve
// both boot creates before the tab strip mounts, so registrations queue here and flush as
// one batch when a strip attaches. No DOM, no storage, no bridge: plain ids only.

export function createOpenSet() {
  let pending = [];
  let sink = null;
  return {
    get pending() { return pending.slice(); },
    add(id) {
      if (typeof id !== "string" || !id) return false;
      if (sink) { sink([id]); return true; }
      if (pending.includes(id)) return false;
      pending.push(id);
      return true;
    },
    attach(fn) {
      sink = fn;
      if (pending.length) {
        const queued = pending;
        pending = [];
        fn(queued);
      }
      return () => { if (sink === fn) sink = null; };
    },
    reset() { pending = []; sink = null; },
  };
}

export const openSet = createOpenSet();

/** One hook for every resolved create/open answer, called by the app bridge wrapper. */
export function trackOpenedSession(name, answer, target = openSet) {
  if (!answer || typeof answer !== "object") return false;
  const id = name === "session.new" ? answer.id
    : name === "session.open" ? answer.meta?.id
    : undefined;
  return typeof id === "string" && id ? target.add(id) : false;
}
