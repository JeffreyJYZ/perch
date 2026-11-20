// Session-scoped controls: export, stats and move. Mounted into the main header
// beside the session title, never into the rail. All bridge calls go via ctx.invoke.

const NO_SESSION = "No active session";
const COPY_LABEL = "Copy ID", COPIED_LABEL = "Copied", COPIED_MS = 2000;

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

// Same writeText + execCommand fallback the transcript uses, plus a success flag.
function legacyCopy(text) {
	const doc = globalThis.document;
	if (!doc?.createElement || !doc.execCommand) return false;
	const field = doc.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.cssText = "position:fixed;top:0;opacity:0";
	doc.body?.appendChild?.(field);
	field.select?.();
	try { return doc.execCommand("copy") !== false; } finally { field.remove?.(); }
}

async function copyText(text) {
	const nav = globalThis.navigator;
	if (nav?.clipboard?.writeText) {
		try {
			await nav.clipboard.writeText(text);
			return true;
		} catch { /* fall through to the execCommand fallback */ }
	}
	return legacyCopy(text);
}

/** One stats line: `1 turns · write×1, grep×1 · 1 failed · 150 in / 20 out`. */
export function formatStats(s) {
	if (!s) return "";
	const names = Object.entries(s.toolCalls ?? {})
		.map(([name, n]) => `${name}×${n}`)
		.join(", ");
	return `${s.turns} turns · ${names || "no calls"} · ${s.failedCalls} failed · ${s.tokensIn} in / ${s.tokensOut} out`;
}

function button(label, cls, title) {
	const el = document.createElement("button");
	el.type = "button";
	el.className = cls;
	el.textContent = label;
	el.title = title;
	el.dataset.title = title;
	return el;
}

export function mount(root, ctx) {
	const menu = document.createElement("div");
	menu.className = "session-menu";
	menu.hidden = true;

	const row = document.createElement("div");
	row.className = "session-menu-row";
	const markdown = button("Export MD", "session-export", "Export this session as Markdown");
	const json = button("Export JSON", "session-export session-export-json", "Export this session as JSON");
	const statsBtn = button("Stats", "session-stats", "Show tool calls, failures and token counts");
	const move = button("Move", "session-move", "Move this session's worktree directory");
	const copyId = button("Copy ID", "session-copy-id", "Copy this session's ID");
	const path = document.createElement("input");
	path.type = "text";
	path.className = "session-move-path";
	path.setAttribute("aria-label", "Worktree directory");
	path.hidden = true;
	row.append(markdown, json, statsBtn, move, copyId, path);

	const note = document.createElement("p");
	note.className = "session-menu-note control-note";
	note.setAttribute("aria-live", "polite");
	menu.append(row, note);
	root.appendChild(menu);

	const active = () => ctx.state?.get("activeId");
	const worktreeOf = () =>
		(ctx.state?.get("sessions") ?? []).find((s) => s.id === active())?.worktree ?? "";
	const buttons = [markdown, json, statsBtn, move, copyId];
	let lastActive = active();
	let armed = false;
	let copyTimer = null;

	function resetCopy() {
		if (copyTimer !== null) clearTimeout(copyTimer);
		copyTimer = null;
		copyId.textContent = COPY_LABEL;
	}

	function disarm() {
		armed = false;
		path.hidden = true;
		path.disabled = true;
		move.classList.remove("is-armed");
		move.setAttribute("aria-pressed", "false");
		note.textContent = "";
	}

	async function run(name, args, ok) {
		note.textContent = "";
		const id = active();
		if (!id) return;
		try {
			const answer = await ctx.invoke(name, { id, ...args });
			if (answer !== undefined) note.textContent = ok(answer);
		} catch (e) {
			note.textContent = msg(e);
		}
	}

	markdown.addEventListener("click", () =>
		run("session.export", { format: "markdown" }, (a) => `Exported ${a.path}`),
	);
	json.addEventListener("click", () =>
		run("session.export", { format: "json" }, (a) => `Exported ${a.path}`),
	);
	statsBtn.addEventListener("click", () => run("session.stats", {}, formatStats));

	copyId.addEventListener("click", () => {
		const id = active();
		if (!id) return;
		resetCopy();
		void (async () => {
			const ok = await copyText(id);
			if (!ok) {
				note.textContent = "Copy failed";
				return;
			}
			note.textContent = "";
			copyId.textContent = COPIED_LABEL;
			copyTimer = setTimeout(resetCopy, COPIED_MS);
		})();
	});

	async function commitMove() {
		note.textContent = "";
		const id = active();
		if (!id) return;
		const worktree = path.value.trim();
		disarm();
		try {
			const meta = await ctx.invoke("session.move", { id, worktree });
			if (!meta) return;
			const list = await ctx.invoke("session.list");
			if (list) ctx.state.set("sessions", list);
			note.textContent = `Moved to ${meta.worktree}`;
		} catch (e) {
			note.textContent = msg(e);
		}
	}

	move.addEventListener("click", () => {
		if (!active()) return;
		if (!armed) {
			armed = true;
			path.hidden = false;
			path.disabled = false;
			path.value = worktreeOf();
			move.classList.add("is-armed");
			move.setAttribute("aria-pressed", "true");
			note.textContent = "Set a directory, then press Move or Enter to confirm.";
			path.focus();
			return;
		}
		void commitMove();
	});
	path.addEventListener("keydown", (ev) => {
		if (ev.key === "Enter") {
			ev.preventDefault();
			void commitMove();
		} else if (ev.key === "Escape") {
			ev.preventDefault();
			disarm();
		}
	});

	function render() {
		const id = active();
		if (id !== lastActive) {
			disarm();
			resetCopy();
			lastActive = id;
		}
		menu.hidden = !id;
		for (const btn of buttons) {
			btn.disabled = !id;
			btn.title = id ? btn.dataset.title : NO_SESSION;
		}
		if (id && !armed && document.activeElement !== path) path.value = worktreeOf();
	}
	ctx.subscribe((keys) => {
		if (keys.includes("activeId") || keys.includes("sessions")) render();
	});
	render();
	return { formatStats, render };
}
