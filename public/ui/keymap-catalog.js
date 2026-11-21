// The one chord alphabet and action catalog. No DOM and no event matching — those live in
// keymap.js. Split from keymap.js so the grammar and the bindings each stay under the line cap.

export const MODIFIERS = ["mod", "ctrl", "alt", "shift"];
export const NAMED_KEYS = ["enter", "tab", "escape", "up", "down", "left", "right", "space"];
/** Digits are tab-index chords (0 is reset); comma, brackets, backtick and ? carry the rest. */
const PLAIN_KEYS = ",.[]`?0123456789";

export function plainKey(lower) {
  return lower.length === 1 && (/^[a-z]$/.test(lower) || PLAIN_KEYS.includes(lower));
}

/**
 * An unbound action is an explicit null on disk and in a save patch. The grammar
 * speaks the empty string, so every entry crossing that seam is normalised here.
 */
export const UNBOUND = null;

export function isUnbound(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

export function chordText(value) {
  return isUnbound(value) ? "" : String(value).trim();
}

export function storedChord(value) {
  const text = chordText(value);
  return text === "" ? UNBOUND : text;
}

export function normalizeTable(table) {
  const out = {};
  for (const [action, value] of Object.entries(table ?? {})) out[action] = chordText(value);
  return out;
}

/**
 * A press becomes a chord with the same key folding the matcher uses: Arrow
 * prefixes drop, Shift+bracket folds back, and only one primary modifier leads.
 * A bare key or a modifier on its own is not a chord and returns "".
 */
export function chordFromEvent(event) {
  if (!event || typeof event !== "object") return "";
  let key = String(event.key ?? "").toLowerCase();
  if (key.startsWith("arrow") && key.length > 5) key = key.slice(5);
  if (event.shiftKey && key === "}") key = "]";
  else if (event.shiftKey && key === "{") key = "[";
  else if (event.shiftKey && key === "~") key = "`"; // Shift+` reports ~ on a US layout
  // ? is a bare Shift+/ press on a US layout; recording it yields shift+?, not "".
  const question = event.shiftKey && key === "?";
  const primary = event.metaKey ? "mod" : event.ctrlKey ? "ctrl" : question ? "shift" : "";
  if (!primary || ["meta", "control", "alt", "shift"].includes(key)) return "";
  const modifiers = [primary];
  if (event.altKey) modifiers.push("alt");
  if (event.shiftKey && primary !== "shift") modifiers.push("shift");
  return [...modifiers, key].join("+");
}

/** @typedef {{ mod: boolean, ctrl: boolean, alt: boolean, shift: boolean, key: string }} Chord */

export function keyOf(text) {
  const lower = String(text ?? "").toLowerCase();
  if (NAMED_KEYS.includes(lower)) return lower;
  if (plainKey(lower)) return lower;
  throw new Error(
    `${text} is not one key: a letter, a digit, a bracket, a comma, a period, or one of ${NAMED_KEYS.join(", ")}`,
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
  "toggleTerminal",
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
  "cycleMode", // composer agent cycle, beside the other composer chord
  "historyBack",
  "historyForward",
  "previousMessage",
  "nextMessage",
  "zoomReset",
  // ? opens the cheat sheet; it joins the same bindable table as Search and Palette.
  "shortcuts",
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
  toggleTerminal: "mod+shift+`",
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
  // mod+. is free here and is the reference's agent-cycle chord; mod+, already opens Settings.
  cycleMode: "mod+.",
  historyBack: "mod+alt+left",
  historyForward: "mod+alt+right",
  previousMessage: "alt+up",
  nextMessage: "alt+down",
  home: "mod+shift+h",
  zoomReset: "mod+0",
  // The ? key is Shift+/ on a US layout, so the catalog spells its chord with shift.
  shortcuts: "shift+?",
});

// Next project wants mod+shift+], but nextUnread already owns that chord. A taken
// chord leaves the action palette-only until someone rebinds it; a free one claims it.
export const DEFAULT_CHORDS = Object.freeze({
  ...BASE_CHORDS,
  nextProject: Object.values(BASE_CHORDS).includes("mod+shift+]") ? "" : "mod+shift+]",
});

/** Enter with no modifier is send. Fixed, never stored or rebound. */
export const FIXED_SEND = "enter";

/**
 * The cheat sheet's grouping, from the same catalog as the bindings: every bindable
 * action appears in exactly one group, so a new action cannot be hidden from the sheet.
 */
export const CATEGORIES = Object.freeze([
	{ name: "General", actions: ["settings", "search", "palette", "focusInput", "cycleMode", "shortcuts"] },
	{
		name: "Sessions",
		actions: [
			"newSession", "nextSession", "previousSession", "nextUnread",
			"previousUnread", "home", "nextProject",
		],
	},
	{
		name: "Tabs",
		actions: [
			"closeTab", "reopenTab", "activateTab1", "activateTab2", "activateTab3",
			"activateTab4", "activateTab5", "activateTab6", "activateTab7",
			"activateTab8", "activateTab9",
		],
	},
	{ name: "Navigation", actions: ["historyBack", "historyForward", "previousMessage", "nextMessage"] },
	{
		name: "Panes",
		actions: ["toggleBottomPanel", "toggleTerminal", "toggleReview", "toggleSidebar", "debug"],
	},
	{ name: "View", actions: ["zoomReset"] },
]);
