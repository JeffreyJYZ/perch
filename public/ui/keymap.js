// One chord grammar and one keymap. The settings store imports this same module, so a chord is
// parsed and written in exactly one place. This file has no DOM or window dependency: a press is a
// plain event-like object, which keeps the matcher testable without a browser.
//
// A chord is modifiers joined by `+` then one key: `mod+,`, `ctrl+c`, `mod+shift+k`. `mod` is the
// command key and also accepts control, which is how today's ⌘F / Ctrl+F search behaves.
// The alphabet and the action catalog live in keymap-catalog.js; this file is the matcher.

import {
  BINDABLE,
  FIXED_SEND,
  MODIFIERS,
  NAMED_KEYS,
  keyOf,
  plainKey,
  DEFAULT_CHORDS,
} from "./keymap-catalog.js";

export { BINDABLE, FIXED_SEND, MODIFIERS, NAMED_KEYS, DEFAULT_CHORDS };

/**
 * @typedef {{ mod: boolean, ctrl: boolean, alt: boolean, shift: boolean, key: string }} Chord
 * @typedef {{ chords: Record<string,string>, refusals: string[], accepted: Record<string,string> }} Resolved
 */

/**
 * The words a person reads for an action id. The settings label is uppercased by CSS, so
 * `newSession` must arrive here as "New session" or the row reads NEWSESSION. Every camelCase,
 * letter-digit and underscore boundary becomes one space; no acronym needs an override here.
 * @param {string} action
 */
export function actionLabel(action) {
  const spaced = String(action)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])([0-9])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase()
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** @returns {Chord} */
export function parse(text) {
  if (typeof text !== "string" || text.trim() === "") throw new Error("a chord is not empty");
  const parts = text.trim().split("+").map((part) => part.trim());
  const key = keyOf(parts.pop());
  const chord = { mod: false, ctrl: false, alt: false, shift: false, key };
  for (const part of parts) {
    if (!MODIFIERS.includes(part)) {
      throw new Error(`${part} is not a modifier: a chord holds mod, ctrl, alt and shift`);
    }
    if (chord[part]) throw new Error(`${part} is in the chord twice`);
    chord[part] = true;
  }
  if (!chord.mod && !chord.ctrl && !chord.alt && !chord.shift) {
    throw new Error("a chord holds a modifier: mod, ctrl, alt or shift");
  }
  return chord;
}

/** @param {Chord} chord */
export function format(chord) {
  return [...MODIFIERS.filter((name) => chord[name]), chord.key].join("+");
}

/** Two chords overlap when one press could mean either (mod covers control). */
function overlaps(a, b) {
  if (!a || !b || a.key !== b.key || a.alt !== b.alt || a.shift !== b.shift) return false;
  if (a.mod && b.mod) return true;
  if ((a.mod && b.ctrl) || (a.ctrl && b.mod)) return true;
  return a.ctrl === b.ctrl;
}

/**
 * The saved table over the defaults. A chord that cannot be parsed, or that two actions want, is
 * refused in words naming both; the action keeps its default and the bad entry is never accepted.
 * @param {Record<string,string>} [saved]
 * @returns {Resolved}
 */
export function resolveTable(saved = {}) {
  const chords = { ...DEFAULT_CHORDS };
  const accepted = {};
  const refusals = [];
  // An action explicitly unbound here frees its default chord for the rest of
  // this pass, regardless of key order in the saved table.
  const unbound = new Set(
    Object.entries(saved ?? {})
      .filter(([, text]) => text === "")
      .map(([action]) => action),
  );
  for (const [action, text] of Object.entries(saved ?? {})) {
    if (action === "send") {
      refusals.push("send is fixed to Enter and cannot be rebound.");
      continue;
    }
    if (!BINDABLE.includes(action)) {
      refusals.push(`${action} is not an action this window can rebind.`);
      continue;
    }
    if (text === "") {
      chords[action] = ""; // unbound is a valid state, not a bad chord
      accepted[action] = "";
      continue;
    }
    let chord;
    try {
      chord = parse(text);
    } catch (error) {
      refusals.push(`${text} is not a chord: ${error.message}`);
      continue;
    }
    const held = Object.entries(chords).find(
      ([other, otherText]) =>
        other !== action && otherText && !unbound.has(other) && overlaps(chord, parse(otherText)),
    );
    if (held) {
      refusals.push(
        `${format(chord)} is bound to ${action} and to ${held[0]}, and one key answers one action.`,
      );
      continue;
    }
    const written = format(chord);
    chords[action] = written;
    accepted[action] = written;
  }
  return { chords, refusals, accepted };
}

function keyOfEvent(event) {
  let lower = String(event?.key ?? "").toLowerCase();
  // Browsers report arrows as ArrowUp/ArrowDown/ArrowLeft/ArrowRight; the chord
  // alphabet names them up/down/left/right, so fold the prefix before matching.
  if (lower.startsWith("arrow") && lower.length > 5) lower = lower.slice(5);
  // A real Shift+] / Shift+[ press reports } / { on a US layout; fold it back to the
  // bracket so the stored mod+shift+] chord resolves in the browser too, not just in tests.
  if (event?.shiftKey && lower === "}") lower = "]";
  else if (event?.shiftKey && lower === "{") lower = "[";
  // Shift+` reports ~ on a US layout; fold it back so the terminal chord resolves.
  else if (event?.shiftKey && lower === "~") lower = "`";
  if (NAMED_KEYS.includes(lower)) return lower;
  if (plainKey(lower)) return lower;
  return null; // every other key answers nothing
}

function primary(event) {
  return event.metaKey ? "mod" : event.ctrlKey ? "ctrl" : "";
}

function matches(chord, event) {
  if (chord.key !== keyOfEvent(event)) return false;
  const held = primary(event);
  if (chord.mod) {
    if (held !== "mod" && held !== "ctrl") return false;
  } else if (chord.ctrl) {
    if (held !== "ctrl") return false;
  } else if (held !== "") return false;
  return chord.alt === Boolean(event.altKey) && chord.shift === Boolean(event.shiftKey);
}

function chordOfEvent(event) {
  const key = keyOfEvent(event);
  const held = primary(event);
  const chord = {
    mod: held === "mod",
    ctrl: held === "ctrl",
    alt: Boolean(event.altKey),
    shift: Boolean(event.shiftKey),
    key,
  };
  if (!chord.mod && !chord.ctrl && !chord.alt && !chord.shift) return null;
  return chord;
}

/**
 * The action a press means, or null when it answers nothing. A chord an action was rebound away
 * from is checked first, so the old chord is dead rather than shadowed by the new binding.
 * @param {KeyboardEvent} event
 * @param {Record<string,string>} [saved]
 * @returns {string | null}
 */
export function resolve(event, saved = {}) {
  const { chords } = resolveTable(saved);
  const pressed = chordOfEvent(event);
  if (pressed) {
    // Only a live binding answers. A default that was rebound away has no entry
    // here, so it dies on its own; a chord another action now holds still fires
    // for that action (unbind nextUnread, bind nextProject to mod+shift+]).
    for (const [action, text] of Object.entries(chords)) {
      if (text && matches(parse(text), event)) return action;
    }
    return null;
  }
  if (keyOfEvent(event) === FIXED_SEND && !event.shiftKey) return "send";
  return null;
}
