// Turn-done notification. One OS notification per hidden turn boundary — the running→idle edge is
// the boundary, so repeated idle events and per-event chatter can never draw a second one. The
// foreground is silent for the OS notice. Sounds are separate: a failed turn sounds even while the
// window is visible. `notify` asks for authorization itself; the permission probe is not
// implemented on darwin, so this module never calls `requestPermission`. Only `notify` can refuse.
import { createSound } from "./notify-sound.js";
import { mount as mountApprovalAlert } from "./approval-alert.js";
import { mount as mountQuestionDock } from "./question-dock.js";

const PREFIX = "perch — ";
const BODY = "turn finished";
const FAILED = "turn failed:";
const Q_TITLE = "Needs an answer";
const Q_BODY = "A question is waiting";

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

/** A question card follows the approval rule: ask tone, hidden-window notice only. */
export function createQuestionAlert({
  crust,
  visibility = () => globalThis.document?.visibilityState,
  warn = (line) => console.warn(line),
  sound = createSound({ warn }),
} = {}) {
  let active = false;
  let lastSeq = null;
  let warned = false;
  const warnOnce = (line) => {
    if (warned) return;
    warned = true;
    warn(line);
  };

  function wants(settings, key, fallback) {
    const value = settings?.[key];
    return typeof value === "boolean" ? value : fallback;
  }

  function onEvent(event, ctx) {
    if (event?.type === "question") {
      if (!event.question || typeof event.question !== "object") return;
      const arriving = !active;
      active = true;
      const seq = event.seq;
      if (Number.isFinite(seq) && seq === lastSeq) return;
      if (Number.isFinite(seq)) lastSeq = seq;
      if (!arriving) return;
      if (wants(ctx?.state?.settings, "soundOnAsk", true)) sound.playAsk();
      if (visibility() === "visible") return;
      void Promise.resolve(
        crust?.invoke?.("notification", "notify", { title: `${PREFIX}${Q_TITLE}`, body: Q_BODY }),
      ).catch((error) => warnOnce(`notification failed: ${String(error?.message ?? error)}`));
      return;
    }
    if (event?.type === "question-resolved") active = false;
  }

  return { onEvent, clear() { active = false; } };
}

/** Hook events where the state fold already sees them; reset and set never notify. */
export function mount(ctx, options = {}) {
  const warn = options.warn ?? ((line) => console.warn(line));
  const sound = options.sound ?? createSound({ warn });
  const notifyArgs = { crust: globalThis.window?.crust, ...options, warn, sound };
  const notifier = createNotifier(notifyArgs);
  // One mount at the app's existing notify seam; each alert owns its own fold hook.
  const approval = mountApprovalAlert(ctx, { ...options, warn, sound });
  const question = createQuestionAlert(notifyArgs);
  // The dock is the visible half of this alert: it inserts itself above the composer.
  const questionDock = mountQuestionDock(ctx);
  ctx.clearQuestionAlert = () => question.clear();
  const state = ctx.state;
  if (state) {
    // The approval alert hooks the same fold itself; only the turn notifier and the
    // question alert share this wrapper, so no alert sees one event twice.
    const onEvent = (event) => {
      notifier.onEvent(event, ctx);
      question.onEvent(event, ctx);
    };
    const applyEvents = state.applyEvents ?? (() => {});
    state.applyEvents = (events) => {
      for (const event of events ?? []) onEvent(event);
      return applyEvents(events);
    };
    const apply = state.apply ?? (() => {});
    state.apply = (event) => {
      onEvent(event);
      return apply(event);
    };
  }
  return Object.assign(notifier, { approval, question, questionDock });
}
