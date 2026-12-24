// Saved prompt snippets in a small native <dialog>. The picker edits the draft at
// the caret, inserting never sends a turn and never clears the rest of the draft.

import { dialogHead, ensureDialogChrome } from "./dialog-chrome.js";
import { build, doc, el } from "./snippets-dom.js";

const EMPTY = "No snippets yet. Saved snippets appear here.";

const STYLE_ID = "snippets-styles";
function ensureStyles(document) {
	if (!document?.head || !document.createElement || document.getElementById?.(STYLE_ID)) return;
	const link = document.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/snippets.css";
	document.head.append(link);
}

/** Pure caret edit: insert splices at the selection and keeps the rest; replace swaps all. */
export function insertAtCaret(value, start, end, snippet, replace) {
	if (replace) return { value: snippet, caret: snippet.length };
	const a = Number.isInteger(start) ? Math.max(0, Math.min(start, value.length)) : value.length;
	const b = Number.isInteger(end) ? Math.max(a, Math.min(end, value.length)) : a;
	return { value: value.slice(0, a) + snippet + value.slice(b), caret: a + snippet.length };
}

export function mount(root, ctx, ta) {
	const document = doc(root);
	const { button, dialog, list, save, saveRow, name, confirm, noteNode } = build(document, root);
	// The polish sheet loads after the picker sheet, so its spacing wins.
	ensureStyles(document);
	ensureDialogChrome(document);
	const { head, close: closeButton } = dialogHead(
		document,
		"Snippets",
		"snippets-title",
		() => close(),
	);
	dialog.setAttribute?.("aria-labelledby", "snippets-title");
	const body = el(document, "div", "p-dialog-body");
	body.append(list, save, saveRow);
	dialog.append(head, body);
	const setNote = (line) => {
		if (noteNode) noteNode.textContent = line;
	};
	const call = (name, args) =>
		typeof ctx.invoke === "function" ? ctx.invoke(name, args) : ctx.command?.(name, args);

	let items = [];
	let rows = [];

	function close() {
		button.setAttribute?.("aria-expanded", "false");
		saveRow.hidden = true;
		if (!dialog.open) return;
		if (typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
		ta?.focus?.();
	}

	function apply(entry, replace) {
		const before = ta?.value ?? "";
		const start = Number.isInteger(ta?.selectionStart) ? ta.selectionStart : before.length;
		const end = Number.isInteger(ta?.selectionEnd) ? ta.selectionEnd : start;
		const next = insertAtCaret(before, start, end, entry.text, replace);
		if (ta) {
			ta.value = next.value;
			ta.setSelectionRange?.(next.caret, next.caret);
			if (typeof ta.dispatchEvent === "function" && typeof Event === "function") {
				ta.dispatchEvent(new Event("input", { bubbles: true }));
			} else ta.fire?.("input");
		}
		setNote(replace ? `Draft replaced with “${entry.name}”.` : `Inserted “${entry.name}”.`);
		close();
	}

	async function removeSnippet(name) {
		try {
			const answer = await call("snippets.remove", { name });
			items = Array.isArray(answer?.snippets) ? answer.snippets : items;
			draw();
			setNote(`Snippet “${name}” removed.`);
		} catch (e) { setNote("Snippets: " + (e?.message ?? String(e))); }
	}

	function draw() {
		rows = items.map((entry, index) => {
			const row = el(document, "div", `snippets-row${index === 0 ? " is-first" : ""}`);
			row.setAttribute?.("role", "option");
			row.setAttribute?.("aria-label", `${entry.name}: Shift+Enter replaces the draft`);
			const insert = el(document, "button", "snippets-insert");
			insert.type = "button";
			insert.setAttribute?.("aria-label", `${entry.name}: Shift+Enter replaces the draft`);
			insert.append(el(document, "span", "snippets-row-name", entry.name));
			insert.append(el(document, "span", "snippets-row-text", entry.text.slice(0, 60)));
			insert.addEventListener?.("click", (ev) => { ev?.stopPropagation?.(); apply(entry, ev?.shiftKey === true); });
			insert.addEventListener?.("keydown", (ev) => { if (ev?.key !== "Enter") return; ev.preventDefault?.(); apply(entry, ev.shiftKey === true); });

			const remove = el(document, "button", "snippets-remove");
			remove.type = "button";
			remove.setAttribute?.("aria-label", `Remove snippet ${entry.name}`);
			remove.textContent = "×";
			remove.addEventListener?.("click", (ev) => { ev?.stopPropagation?.(); ev?.preventDefault?.(); void removeSnippet(entry.name); });

			row.addEventListener?.("click", (ev) => { if (ev?.target === remove || remove.contains?.(ev?.target)) return; apply(entry, ev?.shiftKey === true); });
			row.addEventListener?.("keydown", (ev) => { if (ev?.key !== "Enter") return; ev.preventDefault?.(); apply(entry, ev.shiftKey === true); });
			row.append(insert, remove);
			return row;
		});
		if (rows.length) list.replaceChildren(...rows);
		else list.replaceChildren(el(document, "p", "snippets-empty", EMPTY));
	}

	async function open() {
		if (button.disabled) return;
		setNote("");
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		button.setAttribute?.("aria-expanded", "true");
		try {
			const answer = await call("snippets.list");
			items = (Array.isArray(answer?.snippets) ? answer.snippets : []).filter(
				(entry) => entry && typeof entry.name === "string" && typeof entry.text === "string",
			);
		} catch (e) {
			items = [];
			setNote("Snippets: " + (e?.message ?? String(e)));
		}
		draw();
		(rows[0] ?? save).focus?.();
	}

	function beginSave() {
		saveRow.hidden = false;
		name.value = "";
		name.focus?.();
	}

	async function confirmSave() {
		const label = (name.value ?? "").trim();
		const draft = ta?.value ?? "";
		if (!label) return setNote("Snippets: name your snippet before saving.");
		if (!draft) return setNote("Snippets: write a draft before saving it.");
		try {
			const answer = await call("snippets.save", { name: label, text: draft });
			items = Array.isArray(answer?.snippets) ? answer.snippets : [];
			draw();
			setNote(answer?.replaced ? `Snippet “${label}” replaced.` : `Snippet “${label}” saved.`);
			close();
		} catch (e) {
			setNote("Snippets: " + (e?.message ?? String(e)));
		}
	}

	function refresh() {
		const id = ctx.state?.get?.("activeId") ?? ctx.state?.activeId ?? null;
		button.disabled = id == null;
		if (id == null) close();
	}

	button.addEventListener?.("click", () => void open());
	save.addEventListener?.("click", beginSave);
	confirm.addEventListener?.("click", () => void confirmSave());
	name.addEventListener?.("keydown", (ev) => {
		if (ev?.key === "Enter") {
			ev.preventDefault?.();
			void confirmSave();
		}
	});
	dialog.addEventListener?.("keydown", (ev) => {
		if (ev?.key === "Escape") {
			ev.preventDefault?.();
			close();
		}
	});
	dialog.addEventListener?.("close", () => {
		button.setAttribute?.("aria-expanded", "false");
		saveRow.hidden = true;
		ta?.focus?.();
	});
	ctx.subscribe?.(refresh);
	refresh();

	return {
		open, close, dialog, button, body, closeButton,
		rows: () => rows.slice(), items: () => items.slice(), apply, beginSave, confirmSave,
	};
}
