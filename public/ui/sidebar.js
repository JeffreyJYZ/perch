// Session list. Reads ctx.state.sessions/activeId; every action goes through ctx.command.

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function mount(root, ctx) {
	const tools = document.createElement("div");
	tools.className = "sidebar-tools";
	const newBtn = document.createElement("button");
	newBtn.type = "button";
	newBtn.textContent = "New session";
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	tools.append(newBtn, note);

	const list = document.createElement("ul");
	list.className = "session-list";
	root.append(tools, list);

	let armedId = null; // delete needs a second press

	function act(name, args, fail) {
		note.textContent = "";
		try {
			Promise.resolve(ctx.command(name, args)).catch((e) => {
				note.textContent = fail + " — " + msg(e);
			});
		} catch (e) {
			note.textContent = fail + " — " + msg(e);
		}
	}

	newBtn.addEventListener("click", () => act("session.new", undefined, "New session: no folder chosen"));

	function render() {
		const sessions = ctx.state.sessions || [];
		const active = ctx.state.activeId;
		list.replaceChildren();
		if (!sessions.length) {
			const li = document.createElement("li");
			li.className = "session-empty";
			li.textContent = "No sessions yet. Choose New session and pick a folder to begin.";
			list.append(li);
			return;
		}
		for (const s of sessions) list.append(row(s, s.id === active));
	}

	function row(s, isActive) {
		const title = s.title || "Untitled session";
		const li = document.createElement("li");
		li.className = "session-row" + (isActive ? " is-active" : "");

		const select = document.createElement("button");
		select.type = "button";
		select.className = "session-title";
		select.textContent = title;
		select.title = (s.worktree || "") + "\n" + (s.model || "");
		select.setAttribute("aria-current", isActive ? "true" : "false");
		select.addEventListener("click", () => {
			armedId = null;
			act("session.select", { id: s.id }, "Open session: could not open");
		});
		select.addEventListener("dblclick", () => beginRename(li, select, title, s.id));

		const rename = document.createElement("button");
		rename.type = "button";
		rename.className = "session-action";
		rename.textContent = "Rename";
		rename.setAttribute("aria-label", "Rename " + title);
		rename.addEventListener("click", () => beginRename(li, select, title, s.id));

		const del = document.createElement("button");
		del.type = "button";
		del.className = "session-action" + (armedId === s.id ? " is-armed" : "");
		del.textContent = armedId === s.id ? "Delete?" : "Delete";
		del.setAttribute("aria-label", (armedId === s.id ? "Confirm delete of " : "Delete ") + title);
		del.addEventListener("click", () => {
			if (armedId !== s.id) {
				armedId = s.id;
				note.textContent = "Delete " + title + ": press Delete again to confirm.";
				render();
				return;
			}
			armedId = null;
			act("session.delete", { id: s.id }, "Delete session: could not delete");
		});

		li.append(select, rename, del);
		return li;
	}

	function beginRename(li, select, oldTitle, id) {
		const input = document.createElement("input");
		input.type = "text";
		input.className = "session-rename";
		input.value = oldTitle;
		input.setAttribute("aria-label", "Session title");
		select.replaceWith(input);
		input.focus();
		input.select();
		let done = false;
		const finish = (save) => {
			if (done) return;
			done = true;
			const title = input.value.trim();
			if (!save) {
				note.textContent = "";
				render();
				return;
			}
			if (!title) {
				note.textContent = "Session title: enter a title.";
				render();
				return;
			}
			act("session.rename", { id, title }, "Rename session: could not rename");
		};
		input.addEventListener("keydown", (ev) => {
			if (ev.key === "Enter") {
				ev.preventDefault();
				finish(true);
			} else if (ev.key === "Escape") {
				ev.preventDefault();
				finish(false);
			}
		});
		input.addEventListener("blur", () => finish(false));
	}

	ctx.subscribe(render);
	render();
}
