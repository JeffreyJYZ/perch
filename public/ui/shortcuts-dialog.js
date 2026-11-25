// Keyboard cheat sheet. A native <dialog> owns the top layer, Esc dismissal and focus
// return; there is no key handler here. Every row is one action and the chord the
// resolved keybind table actually holds — never a guessed symbol or a stale default.

import { CATEGORIES, DEFAULT_CHORDS, chordText } from "./keymap-catalog.js";
import { formatChord } from "./keymap-glyphs.js";
import { trackOverflow } from "./palette-rows.js";

const STYLE_ID = "shortcuts-dialog-styles";
export const DIALOG_ID = "shortcuts-dialog";

// Internal action ids are bindings, not copy. The sheet speaks the user's words.
const LABELS = {
	settings: "Settings",
	search: "Search",
	palette: "Palette",
	focusInput: "Focus input",
	cycleMode: "Cycle build/plan",
	shortcuts: "Keyboard shortcuts",
	newSession: "New session",
	nextSession: "Next session",
	previousSession: "Previous session",
	nextUnread: "Next unread",
	previousUnread: "Previous unread",
	home: "Home",
	nextProject: "Next project",
	toggleBottomPanel: "Toggle bottom panel",
	toggleTerminal: "Toggle terminal",
	toggleReview: "Toggle review",
	toggleSidebar: "Toggle sidebar",
	debug: "Debug",
	closeTab: "Close tab",
	reopenTab: "Reopen tab",
	historyBack: "History back",
	historyForward: "History forward",
	previousMessage: "Previous message",
	nextMessage: "Next message",
	zoomReset: "Reset zoom",
};
for (let i = 1; i <= 9; i += 1) LABELS[`activateTab${i}`] = `Activate tab ${i}`;
Object.freeze(LABELS);

/** Known ids get a human label; an unmapped id is split from camelCase, never printed raw. */
export function humanLabel(action) {
	const id = String(action ?? "");
	if (LABELS[id]) return LABELS[id];
	const words = id
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
		.split(/[\s_-]+/)
		.filter(Boolean)
		.map((word) => word.toLowerCase());
	if (words.length === 0) return "";
	words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
	return words.join(" ");
}

function ensureStyles(doc) {
	if (!doc?.head || !doc.createElement || doc.getElementById?.(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/shortcuts-dialog.css";
	doc.head.appendChild(link);
}

function part(doc, tag, cls) {
	const node = doc.createElement(tag);
	node.className = cls;
	return node;
}

export function mountShortcuts(ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = part(doc, "dialog", "shortcuts-dialog");
	dialog.id = DIALOG_ID;
	dialog.setAttribute("aria-labelledby", `${DIALOG_ID}-title`);

	const head = part(doc, "div", "shortcuts-dialog-head");
	const heading = part(doc, "h2", "eyebrow");
	heading.id = `${DIALOG_ID}-title`;
	heading.textContent = "Keyboard shortcuts";
	const closeButton = part(doc, "button", "shortcuts-dialog-close");
	closeButton.type = "button";
	closeButton.textContent = "Close";
	head.append(heading, closeButton);

	const filter = part(doc, "input", "shortcuts-filter");
	filter.type = "search";
	filter.placeholder = "Filter shortcuts";
	filter.setAttribute("aria-label", "Filter keyboard shortcuts");
	const body = part(doc, "div", "shortcuts-dialog-body");
	dialog.append(head, filter, body);

	function table() {
		const saved = ctx.state?.get("settings")?.keybinds?.chords;
		return saved && typeof saved === "object" ? saved : DEFAULT_CHORDS;
	}

	function draw() {
		body.replaceChildren();
		const query = String(filter.value ?? "").trim().toLowerCase();
		const chords = table();
		for (const category of CATEGORIES) {
			const rows = [];
			for (const action of category.actions) {
				// A saved unbound entry is an empty string: the sheet says "unbound".
				const bound = chordText(chords[action] ?? DEFAULT_CHORDS[action]);
				const chord = formatChord(bound) || "unbound";
				const text = humanLabel(action);
				// Both spellings stay searchable: the stored grammar and the keycaps.
				if (query && !`${action} ${text} ${bound} ${chord}`.toLowerCase().includes(query)) continue;
				const row = part(doc, "div", "shortcuts-row");
				const label = part(doc, "span", "shortcuts-action");
				label.textContent = text;
				const value = part(doc, "span", "shortcuts-chord");
				if (chord === "unbound") value.className = "shortcuts-chord is-unbound";
				value.textContent = chord; // the binding in keycaps, from the one formatter
				row.append(label, value);
				rows.push(row);
			}
			if (rows.length === 0) continue;
			const group = part(doc, "section", "shortcuts-group");
			const title = part(doc, "h3", "shortcuts-group-title");
			title.textContent = category.name;
			group.append(title, ...rows);
			body.appendChild(group);
		}
		trackOverflow(body, "shortcuts-scrolls");
	}

	const isOpen = () => Boolean(dialog.open);
	function close() {
		if (!isOpen()) return;
		if (typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
	}
	function open() {
		if (isOpen()) return;
		filter.value = "";
		draw();
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		trackOverflow(body, "shortcuts-scrolls");
		filter.focus({ preventScroll: true }); // the first field, not the heading
		dialog.scrollTop = 0;
	}

	closeButton.addEventListener("click", close);
	filter.addEventListener("input", draw);
	dialog.addEventListener("close", () => {
		filter.value = "";
	});
	ctx.subscribe?.(draw);
	draw();
	return { open, close, dialog, body, filter, isOpen, draw };
}
