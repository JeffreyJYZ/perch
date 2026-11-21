// Turn-done notification. One OS notification per hidden turn boundary — the running→idle edge is
// the boundary, so repeated idle events and per-event chatter can never draw a second one. The
// foreground is silent for the OS notice. Sounds are separate: a failed turn sounds even while the
// window is visible. `notify` asks for authorization itself; the permission probe is not
// implemented on darwin, so this module never calls `requestPermission`. Only `notify` can refuse.
import { createSound } from "./notify-sound.js";
import { mount as mountApprovalAlert } from "./approval-alert.js";

const PREFIX = "perch — ";
const BODY = "turn finished";
const FAILED = "turn failed:";

export function createNotifier({
  crust,
  visibility = () => globalThis.document?.visibilityState,
  warn = (line) => console.warn(line),
  sound = createSound({ warn }),
} = {}) {
  let armed = false;
  let lastSeq = null;
  let warned = false;
  let failedThisTurn = false;
  let lastFailureSeq = null;
  const warnOnce = (line) => {
    if (warned) return;
    warned = true;
    warn(line);
  };

  // A missing pref keeps its backward-compatible default: done off, failure on.
  function wants(settings, key, fallback) {
    const value = settings?.[key];
    return typeof value === "boolean" ? value : fallback;
  }

  function onStatus(event, ctx) {
    if (event?.turn === "running") {
      armed = true;
      failedThisTurn = false;
      return;
    }
    if (event?.turn !== "idle" || !armed) return;
    armed = false;
    const failed = failedThisTurn;
    failedThisTurn = false;
    const seq = event.seq;
    if (Number.isFinite(seq) && seq === lastSeq) return;
    if (Number.isFinite(seq)) lastSeq = seq;
    const settings = ctx?.state?.settings;
    if (!failed && wants(settings, "soundOnDone", false)) sound.playDone();
    if (visibility() === "visible") return;
    const sessions = ctx?.state?.get("sessions");
    const id = ctx?.state?.get("activeId");
    const title = (Array.isArray(sessions) ? sessions : []).find((item) => item.id === id)?.title ?? id ?? "session";
    void Promise.resolve(
      crust?.invoke?.("notification", "notify", { title: `${PREFIX}${title}`, body: BODY }),
    ).catch((error) => warnOnce(`notification failed: ${String(error?.message ?? error)}`));
  }

  function onEvent(event, ctx) {
    if (event?.type === "note" && typeof event.text === "string" && event.text.startsWith(FAILED)) {
      const seq = event.seq;
      if (Number.isFinite(seq) && seq === lastFailureSeq) return;
      if (Number.isFinite(seq)) lastFailureSeq = seq;
      failedThisTurn = true;
      if (wants(ctx?.state?.settings, "soundOnFail", true)) sound.playFail();
      return;
    }
    if (event?.type === "status") onStatus(event, ctx);
  }

  return {
    /** A status event arms on running, fires once on the next idle, then disarms. */
    onStatus,
    /** Failure notes sound at once; status events take the boundary path above. */
    onEvent,
    /** A session switch drops the pending turn: its boundary belongs to the old session. */
    disarm() {
      armed = false;
      failedThisTurn = false;
    },
  };
}

/** Hook events where the state fold already sees them; reset and set never notify. */
export function mount(ctx, options = {}) {
  const warn = options.warn ?? ((line) => console.warn(line));
  const sound = options.sound ?? createSound({ warn });
  const notifier = createNotifier({ crust: globalThis.window?.crust, ...options, warn, sound });
  // One mount at the app's existing notify seam; the approval alert owns its own fold hook.
  const approval = mountApprovalAlert(ctx, { ...options, warn, sound });
  const state = ctx.state;
  if (state) {
    const applyEvents = state.applyEvents ?? (() => {});
    state.applyEvents = (events) => {
      for (const event of events ?? []) notifier.onEvent(event, ctx);
      return applyEvents(events);
    };
    const apply = state.apply ?? (() => {});
    state.apply = (event) => {
      notifier.onEvent(event, ctx);
      return apply(event);
    };
  }
  return Object.assign(notifier, { approval });
}
