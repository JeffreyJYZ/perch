// One chord grammar and one keymap. The settings store imports this same module, so a chord is
// parsed and written in exactly one place. This file has no DOM or window dependency: a press is a
// plain event-like object, which keeps the matcher testable without a browser.
//
// A chord is modifiers joined by `+` then one key: `mod+,`, `ctrl+c`, `mod+shift+k`. `mod` is the
// command key and also accepts control, which is how today's ⌘F / Ctrl+F search behaves.

/**
 * @typedef {{ mod: boolean, ctrl: boolean, alt: boolean, shift: boolean, key: string }} Chord
 * @typedef {{ chords: Record<string,string>, refusals: string[], accepted: Record<string,string> }} Resolved
 */

export const MODIFIERS = ["mod", "ctrl", "alt", "shift"];
export const NAMED_KEYS = ["enter", "tab", "escape", "up", "down", "space"];
const PLAIN_KEYS = ",[]"; // the comma and the two brackets carry session navigation

function plainKey(lower) {
	return lower.length === 1 && (/^[a-z]$/.test(lower) || PLAIN_KEYS.includes(lower));
}

/** The actions a person can rebind. `send` is not here: Enter stays fixed in the composer. */
export const BINDABLE = [
	"settings",
	"search",
	"palette",
	"newSession",
	"nextSession",
	"previousSession",
	"nextUnread",
	"toggleSidebar",
	"debug",
];

/** The chords the window answers to when the saved table is empty. */
export const DEFAULT_CHORDS = Object.freeze({
	settings: "mod+,",
	search: "mod+f",
	palette: "mod+k",
	newSession: "", // no chord today; listed so one can be bound
	nextSession: "mod+]",
	previousSession: "mod+[",
	nextUnread: "mod+shift+]",
	toggleSidebar: "mod+b",
	debug: "mod+shift+d",
});

/** Enter with no modifier is send. Fixed, never stored or rebound. */
export const FIXED_SEND = "enter";

function keyOf(text) {
	const lower = String(text ?? "").toLowerCase();
	if (NAMED_KEYS.includes(lower)) return lower;
	if (plainKey(lower)) return lower;
	throw new Error(
		`${text} is not one key: a letter, a bracket, a comma, or one of ${NAMED_KEYS.join(", ")}`,
	);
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
			([other, otherText]) => other !== action && otherText && overlaps(chord, parse(otherText)),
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
	// A real Shift+] / Shift+[ press reports } / { on a US layout; fold it back to the
	// bracket so the stored mod+shift+] chord resolves in the browser too, not just in tests.
	if (event?.shiftKey && lower === "}") lower = "]";
	else if (event?.shiftKey && lower === "{") lower = "[";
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
		for (const [action, defaultText] of Object.entries(DEFAULT_CHORDS)) {
			if (defaultText && defaultText !== chords[action] && overlaps(pressed, parse(defaultText))) {
				return null;
			}
		}
	}
	for (const [action, text] of Object.entries(chords)) {
		if (text && matches(parse(text), event)) return action;
	}
	if (!pressed && keyOfEvent(event) === FIXED_SEND && !event.shiftKey) return "send";
	return null;
}
