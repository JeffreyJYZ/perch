// Bridge calls, transcript notes and the two document-wide appearance helpers. Split from
// app.js so the boot list stays under the line cap; the only state here is what ctx carries.

import { trackOpenedSession } from "./open-set.js";
import { refusalFor } from "./refusal-notice.js";

export function note(ctx, text) {
  const items = [...(ctx.state?.get("items") ?? []), { kind: "note", text }];
  ctx.state?.set("items", items);
}

export function refusedNote(ctx, text) {
  const notice = refusalFor(text);
  if (ctx.state?.get("notice")?.raw === notice.raw) return;
  // Raw text stays in the page log, never in the transcript or the banner.
  console.warn?.(text);
  ctx.state?.set?.("notice", notice);
}

/** A notice is a live condition: a successful retry or a saved fix clears it. */
export function clearRefusal(ctx, name) {
  const notice = ctx.state?.get?.("notice");
  if (!notice) return false;
  if (name !== "settings.save" && notice.source !== name) return false;
  ctx.state?.set?.("notice", null);
  return true;
}

/** The app's own sentence from a bridge error: crust wraps a handler throw in a prefix and a
 *  parenthetical origin note, which describe the plumbing rather than the failure. */
export function appSentence(message) {
  const text = String(message ?? "");
  const wrapped = text.match(
    /^(?:.*?)plugin handler threw:\s*([\s\S]*?)\s*\(the error came from the handler, not the bridge\)$/,
  );
  return wrapped ? wrapped[1] : text;
}

/** One line for the status bar: a bridge error can carry newlines, and the bar is one row. */
export function statusLine(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

export async function invoke(ctx, name, args = {}, options = {}) {
  try {
    // The two-argument form is the app form: `invoke(name, args)` reaches `app.invoke`, which
    // runs `app.command(name)`. Passing "app" as the first argument takes the *plugin* form
    // instead and asks for `app.<name>`, a command no app registers — every call came back
    // `unknown-command` while the bridge, the grants and the handlers were all fine.
    const answer = await window.crust.invoke(name, args);
    clearRefusal(ctx, name);
    // Every resolved create/open registers here, before any strip exists: both boot
    // creates can resolve while the page is still mounting.
    trackOpenedSession(name, answer);
    return answer;
  } catch (error) {
    const raw = error?.message ? String(error.message) : String(error);
    const sentence = `${name} refused: ${appSentence(raw)}`;
    // Boot calls own their failure: one transcript note, never state.error, never #banner.
    if (options.boot) {
      refusedNote(ctx, sentence);
      return undefined;
    }
    if (options.quiet) {
      options.onFailure?.(sentence);
      return undefined;
    }
    // A background refresh is not a person action: one status line, no transcript note, so
    // the same failure cannot land in the journal twice.
    ctx.state?.patch({ error: statusLine(sentence) });
    if (!options.background) refusedNote(ctx, sentence);
    return undefined;
  }
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
}

export function setLocale() {
  const locale = navigator.language;
  document.documentElement.lang = locale;
  document.documentElement.dir = /^(ar|ckb|dv|fa|he|ku|ps|sd|ug|ur|yi)(?:-|$)/i.test(locale)
    ? "rtl"
    : "ltr";
}
