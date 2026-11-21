// The one chord alphabet and action catalog. No DOM and no event matching — those live in
// keymap.js. Split from keymap.js so the grammar and the bindings each stay under the line cap.

export const MODIFIERS = ["mod", "ctrl", "alt", "shift"];
export const NAMED_KEYS = ["enter", "tab", "escape", "up", "down", "left", "right", "space"];
/** Digits are tab-index chords; the comma and brackets carry settings and session navigation. */
const PLAIN_KEYS = ",[]123456789";

export function plainKey(lower) {
  return lower.length === 1 && (/^[a-z]$/.test(lower) || PLAIN_KEYS.includes(lower));
}

/** @typedef {{ mod: boolean, ctrl: boolean, alt: boolean, shift: boolean, key: string }} Chord */

export function keyOf(text) {
  const lower = String(text ?? "").toLowerCase();
  if (NAMED_KEYS.includes(lower)) return lower;
  if (plainKey(lower)) return lower;
  throw new Error(
    `${text} is not one key: a letter, a digit, a bracket, a comma, or one of ${NAMED_KEYS.join(", ")}`,
  );
}

/** The actions a person can rebind. `send` is not here: Enter stays fixed in the composer. */
export const BINDABLE = [
  // original nine
  "settings",
  "search",
  "palette",
  "newSession",
  "nextSession",
  "previousSession",
  "nextUnread",
  "previousUnread",
  "toggleBottomPanel",
  "toggleReview",
  "home",
  "nextProject",
  "toggleSidebar",
  "debug",
  // tab strip
  "closeTab",
  "reopenTab",
  "activateTab1",
  "activateTab2",
  "activateTab3",
  "activateTab4",
  "activateTab5",
  "activateTab6",
  "activateTab7",
  "activateTab8",
  "activateTab9",
  // moving through a conversation and a window history
  "focusInput",
  "historyBack",
  "historyForward",
  "previousMessage",
  "nextMessage",
];

/** The chords the window answers to when the saved table is empty. */
const BASE_CHORDS = Object.freeze({
  settings: "mod+,",
  search: "mod+f",
  palette: "mod+k",
  newSession: "mod+t",
  nextSession: "mod+]",
  previousSession: "mod+[",
  nextUnread: "mod+shift+]",
  previousUnread: "mod+shift+[",
  toggleBottomPanel: "mod+j",
  toggleReview: "mod+shift+r",
  toggleSidebar: "mod+b",
  debug: "mod+shift+d",
  closeTab: "mod+w",
  reopenTab: "mod+shift+t",
  activateTab1: "mod+1",
  activateTab2: "mod+2",
  activateTab3: "mod+3",
  activateTab4: "mod+4",
  activateTab5: "mod+5",
  activateTab6: "mod+6",
  activateTab7: "mod+7",
  activateTab8: "mod+8",
  activateTab9: "mod+9",
  focusInput: "mod+l",
  historyBack: "mod+alt+left",
  historyForward: "mod+alt+right",
  previousMessage: "alt+up",
  nextMessage: "alt+down",
  home: "mod+shift+h",
});

// Next project wants mod+shift+], but nextUnread already owns that chord. A taken
// chord leaves the action palette-only until someone rebinds it; a free one claims it.
export const DEFAULT_CHORDS = Object.freeze({
  ...BASE_CHORDS,
  nextProject: Object.values(BASE_CHORDS).includes("mod+shift+]") ? "" : "mod+shift+]",
});

/** Enter with no modifier is send. Fixed, never stored or rebound. */
export const FIXED_SEND = "enter";
