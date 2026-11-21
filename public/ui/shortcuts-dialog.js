// Keyboard cheat sheet. A native <dialog> owns the top layer, Esc dismissal and focus
// return; there is no key handler here. Every row is one action and the chord the
// resolved keybind table actually holds — never a guessed symbol or a stale default.

import { CATEGORIES, DEFAULT_CHORDS, chordText } from "./keymap-catalog.js";

const STYLE_ID = "shortcuts-dialog-styles";
export const DIALOG_ID = "shortcuts-dialog";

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
	heading.tabIndex = -1; // focus the title, never a control below the fold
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
				const chord = chordText(chords[action] ?? DEFAULT_CHORDS[action]) || "unbound";
				if (query && !`${action} ${chord}`.toLowerCase().includes(query)) continue;
				const row = part(doc, "div", "shortcuts-row");
				const label = part(doc, "span", "shortcuts-action");
				label.textContent = action;
				const value = part(doc, "span", "shortcuts-chord");
				value.textContent = chord; // exactly as bound, no modifier guessing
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
		heading.focus({ preventScroll: true });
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
