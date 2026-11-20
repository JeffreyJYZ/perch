// Sessions lane: export, stats and move controls for the active session.
// Mounted with mount(root, ctx); every bridge call goes through ctx.invoke.

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

/** One stats line: `1 turns · write×1, grep×1 · 1 failed · 150 in / 20 out`. */
export function formatStats(s) {
	if (!s) return "";
	const names = Object.entries(s.toolCalls ?? {})
		.map(([name, n]) => `${name}×${n}`)
		.join(", ");
	return `${s.turns} turns · ${names || "no calls"} · ${s.failedCalls} failed · ${s.tokensIn} in / ${s.tokensOut} out`;
}

function button(label, cls) {
	const el = document.createElement("button");
	el.type = "button";
	el.className = cls;
	el.textContent = label;
	return el;
}

export function mount(root, ctx) {
	const bar = document.createElement("div");
	bar.className = "session-menu";
	const markdown = button("Export markdown", "session-export");
	const json = button("Export JSON", "session-export");
	const statsBtn = button("Stats", "session-stats");
	const path = document.createElement("input");
	path.type = "text";
	path.className = "session-move-path";
	path.setAttribute("aria-label", "Worktree directory");
	const move = button("Move", "session-move");
	const note = document.createElement("p");
	note.className = "session-menu-note control-note";
	note.setAttribute("aria-live", "polite");
	bar.append(markdown, json, statsBtn, path, move, note);
	root.appendChild(bar);

	const active = () => ctx.state?.get("activeId");
	const worktreeOf = () =>
		(ctx.state?.get("sessions") ?? []).find((s) => s.id === active())?.worktree ?? "";

	async function run(name, args, ok) {
		note.textContent = "";
		const id = active();
		if (!id) {
			note.textContent = "No session open. Open one first.";
			return;
		}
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
	statsBtn.addEventListener("click", () =>
		run("session.stats", {}, (a) => formatStats(a)),
	);
	move.addEventListener("click", async () => {
		note.textContent = "";
		const id = active();
		if (!id) {
			note.textContent = "No session open. Open one first.";
			return;
		}
		try {
			const meta = await ctx.invoke("session.move", { id, worktree: path.value.trim() });
			if (!meta) return;
			const list = await ctx.invoke("session.list");
			if (list) ctx.state.set("sessions", list); // sidebar redraws without a restart
			note.textContent = `Moved to ${meta.worktree}`;
		} catch (e) {
			note.textContent = msg(e);
		}
	});

	function render() {
		if (document.activeElement !== path) path.value = worktreeOf();
	}
	ctx.subscribe((keys) => {
		if (keys.includes("activeId") || keys.includes("sessions")) render();
	});
	render();
	return { formatStats, render };
}
