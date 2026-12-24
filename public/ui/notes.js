// Per-worktree scratchpad in localStorage. The Notes action opens a native dialog;
// text saves debounced, Esc/Done flush it, and the prompt draft is never touched.
import { dialogHead, ensureDialogChrome } from "./dialog-chrome.js";

export const NOTE_SAVE_MS = 400;
export const NOTES_KEY = "perch.notes.v1";

const STYLE_ID = "notes-styles";
function ensureStyles(doc) {
	if (!doc?.head || !doc.createElement || doc.getElementById?.(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/notes.css";
	doc.head.appendChild(link);
}

function store() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

export function readNotes() {
	let raw;
	try {
		raw = store()?.getItem(NOTES_KEY);
	} catch {
		return {};
	}
	if (!raw) return {};
	let value;
	try {
		value = JSON.parse(raw);
	} catch {
		return {};
	}
	if (!value || typeof value !== "object" || Array.isArray(value)) return {};
	const out = {};
	for (const [key, text] of Object.entries(value)) {
		if (typeof key === "string" && typeof text === "string") out[key] = text;
	}
	return out;
}

export function writeNote(key, text) {
	if (!key) return;
	const all = readNotes();
	all[key] = String(text ?? "");
	try {
		store()?.setItem(NOTES_KEY, JSON.stringify(all));
	} catch {
		// Private mode or a full quota: the note stays in the open dialog.
	}
}

export function countWords(text) {
	return String(text ?? "")
		.trim()
		.split(/\s+/)
		.filter(Boolean).length;
}

/** Adds the Notes header action and its dialog to the session menu row. */
export function mountNotes(row, ctx, keyOf) {
	ensureStyles(document);
	ensureDialogChrome(document);
	const button = document.createElement("button");
	button.type = "button";
	button.className = "session-notes";
	button.textContent = "Notes";
	button.title = "Open a session: notes belong to a worktree";
	button.dataset.title = button.title;
	button.dataset.titleOff = "Home has no worktree: open a session to write notes";
	row.append(button);

	const dialog = document.createElement("dialog");
	dialog.className = "project-dialog notes-dialog";
	// Idle has no field chrome; focus switches to the edit frame. Wave 93k skin.
	dialog.classList.add("notes-idle");
	const { head, close: closeIcon } = dialogHead(document, "Notes", "notes-title", () => close());
	dialog.setAttribute("aria-labelledby", "notes-title");
	const textarea = document.createElement("textarea");
	textarea.className = "notes-input";
	textarea.rows = 12;
	textarea.autofocus = true;
	textarea.placeholder = "Write a note for this session…";
	textarea.setAttribute("aria-label", "Worktree notes");
	const count = document.createElement("p");
	count.className = "notes-count";
	count.setAttribute("aria-live", "polite");
	const done = document.createElement("button");
	done.type = "button";
	done.className = "notes-done";
	done.textContent = "Done";
	const footer = document.createElement("div");
	footer.className = "notes-footer";
	footer.append(count, done);
	const body = document.createElement("div");
	body.className = "p-dialog-body";
	body.append(textarea, footer);
	dialog.append(head, body);
	row.append(dialog);

	let timer = null;
	let openKey = "";

	function flush() {
		if (timer !== null) {
			clearTimeout(timer);
			timer = null;
		}
		if (openKey) writeNote(openKey, textarea.value ?? "");
	}

	function close() {
		flush();
		dialog.classList.add("notes-idle");
		dialog.classList.remove("notes-edit");
		openKey = "";
		if (!dialog.open) return;
		if (typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
	}

	button.addEventListener("click", () => {
		const key = keyOf();
		if (!key) return;
		openKey = key;
		textarea.value = readNotes()[key] ?? "";
		count.textContent = `${countWords(textarea.value)} words`;
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		textarea.focus?.();
	});

	textarea.addEventListener?.("input", () => {
		const value = textarea.value ?? "";
		count.textContent = `${countWords(value)} words`;
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			if (openKey) writeNote(openKey, textarea.value ?? "");
		}, NOTE_SAVE_MS);
	});
	textarea.addEventListener?.("focus", () => {
		dialog.classList.remove("notes-idle");
		dialog.classList.add("notes-edit");
	});
	textarea.addEventListener?.("blur", () => {
		dialog.classList.add("notes-idle");
		dialog.classList.remove("notes-edit");
	});
	done.addEventListener?.("click", close);
	dialog.addEventListener?.("cancel", (ev) => {
		ev?.preventDefault?.();
		close();
	});
	dialog.addEventListener?.("close", () => {
		openKey = "";
	});

	function seed(text) {
		const key = keyOf();
		if (key) writeNote(key, text ?? "");
	}
	return {
		button, dialog, textarea, count, done, footer, close, flush, seed,
		open: () => button.fire("click"),
	};
}
