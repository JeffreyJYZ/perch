// One 11px ghost pill above the composer textarea: `2/5 todos`. Click opens a read-only
// list; Escape closes it and returns focus to the pill. The list comes only from
// `todo.list`, re-read on idle and on session open — never polled, never edited here.

import { keysInclude } from "./state-keys.js";

const LINK_ID = "todo-pill-styles";
const GLYPH = { completed: "✓", in_progress: "•", pending: "○" };
const WORD = { completed: "completed", in_progress: "in progress", pending: "pending" };

function doc(root) {
	return root?.ownerDocument ?? globalThis.document;
}

function ensureStyles(document) {
	if (!document?.head || !document.createElement) return;
	if (typeof document.getElementById === "function" && document.getElementById(LINK_ID)) return;
	const link = document.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/todo-pill.css";
	document.head.append(link);
}

function insertBefore(parent, node, ref) {
	if (typeof parent.insertBefore === "function") {
		parent.insertBefore(node, ref);
		return;
	}
	const kids = parent.children ?? [];
	const at = kids.indexOf(ref);
	kids.splice(at < 0 ? kids.length : at, 0, node);
	parent.children = kids;
}

function el(document, tag, cls, text) {
	const node = document.createElement(tag);
	node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

function row(document, item) {
	const status = item?.status === "completed" || item?.status === "in_progress" ? item.status : "pending";
	const li = el(document, "li", status === "in_progress" ? "todo-row todo-row-active" : "todo-row");
	const glyph = el(document, "span", "todo-glyph", GLYPH[status]);
	glyph.setAttribute("aria-hidden", "true");
	const word = el(document, "span", "sr-only", WORD[status]);
	const text = el(document, "span", "todo-text", typeof item?.text === "string" ? item.text : "");
	li.append(glyph, word, text);
	return li;
}

/** `ctx.invoke("todo.list", {id})` is the one source; this module holds only the last read. */
export function mount(root, ctx, textarea) {
	const document = doc(root);
	ensureStyles(document);
	const line = el(document, "div", "todo-pill-row");
	const pill = el(document, "button", "todo-pill");
	pill.type = "button";
	pill.hidden = true;
	pill.setAttribute("aria-expanded", "false");
	const panel = el(document, "div", "todo-popover");
	panel.hidden = true;
	const list = el(document, "ul", "todo-list");
	// role=list restores the semantics Safari drops on a flex <ul>.
	list.setAttribute("role", "list");
	panel.append(list);
	line.append(pill, panel);
	const parent = textarea?.parentNode ?? root;
	if (parent) insertBefore(parent, line, textarea);

	let items = [];

	function paint() {
		list.replaceChildren(...items.map((item) => row(document, item)));
	}

	function close(returnFocus) {
		if (panel.hidden) return;
		panel.hidden = true;
		pill.setAttribute("aria-expanded", "false");
		if (returnFocus) pill.focus?.();
	}

	function draw() {
		const total = items.length;
		if (total === 0) close(false);
		const done = items.filter((item) => item?.status === "completed").length;
		pill.textContent = `${done}/${total} todos`;
		pill.hidden = total === 0;
		if (!panel.hidden) paint();
	}

	function toggle() {
		if (!panel.hidden) {
			close(false);
			return;
		}
		paint();
		panel.hidden = false;
		pill.setAttribute("aria-expanded", "true");
	}

	async function refresh() {
		const id = ctx.state?.activeId;
		if (!id) {
			items = [];
			draw();
			return;
		}
		try {
			const answer = await ctx.invoke?.("todo.list", { id });
			if (ctx.state?.activeId !== id) return; // a newer session won the race
			items = Array.isArray(answer?.items) ? answer.items : [];
			draw();
		} catch {
			items = [];
			draw();
		}
	}

	// Idle and session-open can arrive in the same tick; one microtask reads once.
	let queued = false;
	function schedule() {
		if (queued) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			void refresh();
		});
	}

	pill.addEventListener("click", toggle);
	const onEscape = (ev) => {
		if (ev.key === "Escape") {
			ev.preventDefault?.();
			close(true);
		}
	};
	// Both controls: a key on either closes, even where the webview does not bubble it.
	pill.addEventListener("keydown", onEscape);
	panel.addEventListener("keydown", onEscape);
	ctx.subscribe?.((keys) => {
		if (keysInclude(keys, "activeId")) {
			close(false);
			schedule();
		} else if (keysInclude(keys, "turn") && ctx.state?.turn === "idle") {
			schedule();
		}
	});
	void refresh();
	return { line, pill, panel, list, refresh, close };
}

export { GLYPH };
