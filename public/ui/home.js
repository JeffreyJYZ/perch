// Home lane: the quiet landing when sessions exist and none is active. Onboarding
// owns the empty case; the transcript owns the open one. Rows reuse the rail's
// session.select path; the filter reuses sidebar-search.js's visible()/noMatch()
// rule, one rule, not a second copy, as a pure draw, no backend call.

import { isFullRedraw, keysInclude } from "./state-keys.js";
import { noMatch, visible } from "./sidebar-search.js";
import { createTabStore } from "./tabs-store.js";
import {
	findSessionButton,
	focusedId,
	header,
	panel,
	projectHeader,
	sessionRow,
} from "./home-rows.js";
import {
	loadHomeProjects,
	recentlyClosed,
	recency,
	timeGroup,
} from "./home-groups.js";

export { basename, relativeTime } from "./home-groups.js";

const MAX_ROWS = 8;

export function mount(root, ctx) {
	if (!root?.replaceChildren) return { render() {} };
	let showing = false;
	let field = null;
	let listEl = null;
	let closedEl = null;
	let sessions = [];

	// Pure DOM redraw over the in-memory list: no invoke, no command. Time and
	// project headers come from the rows themselves; projects.list is read once.
	function drawList() {
		if (!listEl || !field) return;
		const { typed, query, rows } = visible(field, sessions);
		listEl.replaceChildren();
		if (!rows.length) {
			if (query) {
				const line = noMatch(typed);
				line.classList.add("home-empty");
				listEl.append(line);
			}
			return;
		}
		const newest = [...rows]
			.sort((a, b) => recency(b) - recency(a))
			.slice(0, MAX_ROWS);
		let lastTime = null;
		let lastProject = null;
		for (const s of newest) {
			const time = timeGroup(s);
			if (time !== lastTime) {
				listEl.append(header(time, "home-time"));
				lastTime = time;
				lastProject = null;
			}
			const key = s.worktree ?? "";
			if (key !== lastProject) {
				listEl.append(projectHeader(key));
				lastProject = key;
			}
			listEl.append(sessionRow(ctx, s));
		}
	}
	function drawClosed() {
		if (!closedEl) return;
		const store = createTabStore(ctx.storage);
		const recent = store.recent ?? [];
		closedEl.replaceChildren();
		if (recent.length) {
			const li = document.createElement("li");
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = "home-reopen";
			btn.textContent = "Reopen last closed";
			btn.setAttribute("aria-label", "Reopen last closed");
			btn.addEventListener("click", () => ctx.command?.("tab.reopen"));
			li.append(btn);
			closedEl.append(li);
		}
		for (const s of recentlyClosed(store.recent, sessions)) {
			closedEl.append(sessionRow(ctx, s, "home-closed-row"));
		}
	}
	function render() {
		const next = ctx.state?.get?.("sessions") ?? [];
		const activeId = ctx.state?.get?.("activeId") ?? null;
		if (!next.length || activeId != null) {
			root.replaceChildren();
			root.hidden = true;
			showing = false;
			field = null;
			listEl = null;
			closedEl = null;
			sessions = next;
			return;
		}
		const restoreId = focusedId(root);
		const keepQuery = field?.value ?? "";
		const fieldHadFocus =
			Boolean(field) && globalThis.document?.activeElement === field;
		sessions = next;
		const built = panel(ctx, drawList);
		field = built.field;
		listEl = built.list;
		closedEl = built.closed;
		field.value = keepQuery;
		root.replaceChildren(built.nav);
		root.hidden = false;
		showing = true;
		drawList();
		drawClosed();
		// projects.list resolves async; redraw only while this page is still shown.
		// A test harness may restore its document before the promise settles.
		const doc = globalThis.document;
		void loadHomeProjects().then(() => {
			if (showing && globalThis.document === doc) drawList();
		});
		if (fieldHadFocus) field.focus?.();
		else if (restoreId) findSessionButton(root, restoreId)?.focus?.();
	}
	// `/` focuses the field only while home shows, so it cannot steal the
	// composer's slash. Never take a key already inside a text field.
	function keydown(ev) {
		if (ev.key !== "/" || !showing || !field) return;
		const tag = String(ev.target?.tagName ?? "").toUpperCase();
		if (tag === "INPUT" || tag === "TEXTAREA") return;
		ev.preventDefault?.();
		field.focus?.();
	}
	globalThis.document?.addEventListener?.("keydown", keydown);
	ctx.subscribe?.((keys) => {
		if (
			isFullRedraw(keys) ||
			keysInclude(keys, "sessions") ||
			keysInclude(keys, "activeId")
		)
			render();
	});
	render();
	return { render };
}
