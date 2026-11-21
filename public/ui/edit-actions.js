// The native Edit rows park page actions on the ui-state channel; menu-nav.js hands them here.
// One implementation for cut/copy/paste/delete/selectAll: the focused editable is the target when
// there is one, otherwise a live transcript selection. With neither, the action answers nothing —
// a menu click never invents an empty clipboard string. Delete is stricter: it needs a real
// selection, so a collapsed caret does nothing instead of behaving like Backspace. A browser
// refusal is one console line, never a transcript note. No bridge call and no DOM at import time,
// so page-unit tests supply their own.

function editableOf(active) {
	if (!active) return null;
	const tag = String(active.tagName ?? "").toLowerCase();
	if (tag === "input" || tag === "textarea") return active;
	const attr = active.getAttribute?.("contenteditable");
	if (active.isContentEditable === true || (attr != null && String(attr).toLowerCase() !== "false")) {
		return active;
	}
	return null;
}

/** Resolve the one target an edit action may act on. Exported so tests can pin the two states. */
export function editTarget(doc, active, selection) {
	const editable = editableOf(active ?? doc?.activeElement);
	if (editable) return { editable, selection: null };
	const live = selection ?? doc?.getSelection?.();
	if (live && !live.isCollapsed && !live.collapsed && String(live.toString?.() ?? "").trim()) {
		return { editable: null, selection: live };
	}
	return { editable: null, selection: null };
}

/**
 * Delete must never act like Backspace: only a real selection counts. A selected range in an input
 * or textarea is one; a contenteditable needs a non-collapsed, non-empty live selection.
 */
function hasSelection(found, doc, selection) {
	if (found.selection) return true; // editTarget only returns a non-collapsed, non-empty one
	const editable = found.editable;
	if (!editable) return false;
	if (typeof editable.selectionStart === "number" && typeof editable.selectionEnd === "number") {
		return editable.selectionEnd > editable.selectionStart;
	}
	const live = selection ?? doc?.getSelection?.();
	return Boolean(
		live && !live.isCollapsed && !live.collapsed && String(live.toString?.() ?? "").trim(),
	);
}

export function createEditActions({
	doc = globalThis.document,
	nav = globalThis.navigator,
	log = (line) => console.warn(line),
	active,
	selection,
} = {}) {
	const target = () => editTarget(doc, active, selection);

	function exec(command, value) {
		if (typeof doc?.execCommand !== "function") {
			log(`edit.${command}: execCommand unavailable`);
			return;
		}
		try {
			// insertText needs the value argument; the other three use the existing selection.
			const ok = value === undefined ? doc.execCommand(command) : doc.execCommand(command, false, value);
			if (ok === false) log(`edit.${command}: refused`);
		} catch (error) {
			log(`edit.${command}: ${String(error)}`);
		}
	}

	/** Cut, Copy and Select All work on either target: the browser already holds the selection. */
	function selected(command) {
		const found = target();
		if (!found.editable && !found.selection) return;
		exec(command);
	}

	/** Paste needs an insertion point; a transcript selection alone is not one. */
	async function paste() {
		const { editable } = target();
		if (!editable) return;
		const readText = nav?.clipboard?.readText;
		if (typeof readText !== "function") {
			log("edit.paste: clipboard.readText unavailable");
			return;
		}
		let text;
		try {
			text = await readText.call(nav.clipboard);
		} catch (error) {
			log(`edit.paste: ${String(error)}`);
			return;
		}
		if (typeof text !== "string" || text === "") return;
		// The async read may have cost focus; put the caret back before the synchronous insert.
		editable.focus?.();
		exec("insertText", text);
	}

	/** Delete removes a selected range; a collapsed caret is a no-op, never a Backspace. */
	function remove() {
		const found = target();
		if (!hasSelection(found, doc, selection)) return;
		exec("delete");
	}

	const actions = {
		cut: () => selected("cut"),
		copy: () => selected("copy"),
		delete: () => remove(),
		selectAll: () => selected("selectAll"),
		paste,
	};
	return {
		...actions,
		target,
		run(name) {
			const action = actions[name];
			if (action) void action();
		},
	};
}
