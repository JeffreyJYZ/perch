// Hover/focus peek for one session row. One read after 500ms, never a poll.
// The popover is inert (pointer-events:none), never takes focus, and the row keeps
// its title attribute; a refusal leaves the row exactly as it was.

import { relativeTime, worktreeName } from "./home-groups.js";

export const PEEK_ID = "session-peek";
export const DELAY_MS = 500;
const ROW_CLASS = "session-row";

function el(document, tag, cls) {
	const node = document.createElement(tag);
	node.className = cls;
	return node;
}

function within(root, node) {
	if (!root || !node) return false;
	if (typeof root.contains === "function") return root.contains(node);
	for (let n = node; n; n = n.parentNode ?? n.parent) if (n === root) return true;
	return false;
}

function rowOf(list, target) {
	for (let n = target; n && n !== list; n = n.parentNode ?? n.parent) {
		if ((n.className || "").split(/\s+/).includes(ROW_CLASS)) return n;
	}
	return null;
}

/** list is the session list that survives redraws; timing is injectable for tests. */
export function mountPeek(list, ctx, options = {}) {
	const doc = options.document ?? list?.ownerDocument ?? globalThis.document;
	const host = doc?.body ?? doc?.createElement("div");
	const pop = el(doc, "div", "session-peek");
	pop.id = PEEK_ID;
	pop.hidden = true;
	pop.setAttribute("role", "tooltip");
	const title = el(doc, "p", "session-peek-title");
	const meta = el(doc, "p", "session-peek-meta");
	const last = el(doc, "p", "session-peek-last");
	pop.append(title, meta, last);
	host.append(pop);

	const delay = options.delay ?? DELAY_MS;
	const schedule = options.schedule ?? ((fn, ms) => setTimeout(fn, ms));
	const cancel = options.cancel ?? ((id) => clearTimeout(id));
	let timer = null;
	let gen = 0;
	let shown = null;
	let described = null;

	function close() {
		pop.hidden = true;
		if (described) {
			if (described.previous) described.row.setAttribute("aria-describedby", described.previous);
			else described.row.removeAttribute("aria-describedby");
			described = null;
		}
		shown = null;
	}

	function dismiss() {
		if (timer !== null) cancel(timer);
		timer = null;
		gen++;
		close();
	}

	async function load(row, id, mine) {
		let answer;
		try {
			// quiet: the shared bridge wrapper writes a transcript note on a refusal;
			// a peek refusal must leave the row and the transcript untouched.
			answer = await ctx.invoke?.("session.peek", { id }, { quiet: true });
		} catch {
			return; // a refusal draws nothing and writes no note
		}
		if (mine !== gen || !answer || answer.ok === false) return;
		if (shown && shown !== row) close();
		title.textContent = typeof answer.title === "string" ? answer.title : "";
		meta.textContent = [worktreeName(answer.worktree), relativeTime(answer.updatedAt)]
			.filter(Boolean)
			.join(" · ");
		last.textContent = typeof answer.last === "string" ? answer.last : "";
		const rect = typeof row.getBoundingClientRect === "function" ? row.getBoundingClientRect() : null;
		if (rect && pop.style) {
			pop.style.left = `${Math.round(rect.right) + 8}px`;
			pop.style.top = `${Math.max(4, Math.round(rect.top))}px`;
		}
		pop.hidden = false;
		described = { row, previous: row.getAttribute?.("aria-describedby") };
		row.setAttribute("aria-describedby", PEEK_ID);
		shown = row;
	}

	function arm(row, id) {
		if (!row || !id) return;
		if (timer !== null) cancel(timer); // a second hover cancels the first timer
		gen++;
		const mine = gen;
		timer = schedule(() => {
			timer = null;
			void load(row, id, mine);
		}, delay);
	}

	const onOver = (ev) => {
		const row = rowOf(list, ev.target);
		if (row) arm(row, row.getAttribute?.("data-session-id"));
	};
	const onOut = (ev) => {
		const row = rowOf(list, ev.target);
		if (row && !within(row, ev.relatedTarget)) dismiss();
	};
	const onFocusIn = (ev) => {
		const row = rowOf(list, ev.target);
		if (!row) return;
		if (shown && shown !== row) close();
		arm(row, row.getAttribute?.("data-session-id"));
	};
	const onFocusOut = (ev) => {
		const row = rowOf(list, ev.target);
		if (row && !within(row, ev.relatedTarget)) dismiss();
	};
	const onEscape = (ev) => {
		if (ev.key !== "Escape" || (!shown && timer === null)) return;
		ev.preventDefault?.();
		const row = shown;
		dismiss();
		row?.focus?.();
	};
	const onScroll = () => dismiss();
	const onDocFocus = (ev) => {
		if (shown && !within(shown, ev.target)) close();
	};

	const listEvents = [
		["mouseover", onOver],
		["mouseout", onOut],
		["focusin", onFocusIn],
		["focusout", onFocusOut],
	];
	for (const [type, fn] of listEvents) list.addEventListener?.(type, fn);
	doc?.addEventListener?.("keydown", onEscape);
	doc?.addEventListener?.("scroll", onScroll, true);
	doc?.addEventListener?.("focusin", onDocFocus);

	return {
		popover: pop,
		arm,
		dismiss,
		stop() {
			dismiss();
			for (const [type, fn] of listEvents) list.removeEventListener?.(type, fn);
			doc?.removeEventListener?.("keydown", onEscape);
			doc?.removeEventListener?.("scroll", onScroll, true);
			doc?.removeEventListener?.("focusin", onDocFocus);
		},
	};
}
