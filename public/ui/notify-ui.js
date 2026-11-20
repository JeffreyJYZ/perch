// Turn-done notification. One OS notification per hidden turn boundary — the running→idle edge is
// the boundary, so repeated idle events and per-event chatter can never draw a second one. The
// foreground is silent. The page talks to crust's `notification` plugin, never to the backend.

const PREFIX = "perch — ";
const BODY = "turn finished";

export function createNotifier({
  crust,
  visibility = () => globalThis.document?.visibilityState,
  warn = (line) => console.warn(line),
} = {}) {
  let armed = false;
  let lastSeq = null;
  let warned = false;
  const warnOnce = (line) => {
    if (warned) return;
    warned = true;
    warn(line);
  };

  return {
    /** A status event arms on running, fires once on the next idle, then disarms. */
    onStatus(event, ctx) {
      if (event?.turn === "running") {
        armed = true;
        return;
      }
      if (event?.turn !== "idle" || !armed) return;
      armed = false;
      const seq = event.seq;
      if (Number.isFinite(seq) && seq === lastSeq) return;
      if (Number.isFinite(seq)) lastSeq = seq;
      if (visibility() === "visible") return;
      const sessions = ctx?.state?.get("sessions");
      const id = ctx?.state?.get("activeId");
      const title = (Array.isArray(sessions) ? sessions : []).find((item) => item.id === id)?.title ?? id ?? "session";
      void Promise.resolve(
        crust?.invoke?.("notification", "notify", { title: `${PREFIX}${title}`, body: BODY }),
      ).catch((error) => warnOnce(`notification failed: ${String(error?.message ?? error)}`));
    },
    /** A session switch drops the pending turn: its boundary belongs to the old session. */
    disarm() {
      armed = false;
    },
    /** Permission is asked once at mount. A refusal logs one line; no dialog loop. */
    async requestPermission() {
      try {
        await crust?.invoke?.("notification", "requestPermission");
      } catch (error) {
        warnOnce(`notification unavailable: ${String(error?.message ?? error)}`);
      }
    },
  };
}

/** Hook status events where the state fold already sees them; reset and set never notify. */
export function mount(ctx, options = {}) {
  const notifier = createNotifier({ crust: globalThis.window?.crust, ...options });
  const state = ctx.state;
  if (state) {
    const applyEvents = state.applyEvents ?? (() => {});
    state.applyEvents = (events) => {
      for (const event of events ?? []) if (event?.type === "status") notifier.onStatus(event, ctx);
      return applyEvents(events);
    };
    const apply = state.apply ?? (() => {});
    state.apply = (event) => {
      if (event?.type === "status") notifier.onStatus(event, ctx);
      return apply(event);
    };
  }
  void notifier.requestPermission();
  return notifier;
}
